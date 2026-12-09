// MEAX Vault: formato de archivo cifrado .fgs
// Compatible byte por byte con CifradoArchivos.ps1 y con la ventana "MEAX Vault · Recuperación".
//
//   v2 (el que se escribe)                 v1 (solo lectura)
//   [4]  "CIFR"                             [4]  "CIFR"
//   [1]  0x02                               [1]  0x01
//   [8]  id de la clave                     [32] salt del archivo
//   [32] salt del archivo                   [16] IV
//   [16] IV                                 [n]  datos AES-256-CBC (PKCS7)
//   [n]  datos AES-256-CBC (PKCS7)          [32] HMAC-SHA256
//   [32] HMAC-SHA256 (encabezado + datos)
//
//   Claves por archivo: PRK = HMAC-SHA256(llave = salt, datos = clave)
//                       enc = HMAC-SHA256(PRK, "cifrado-archivo-v1 enc" || 0x01)
//                       mac = HMAC-SHA256(PRK, "cifrado-archivo-v1 mac" || 0x01)
//   Id de una clave:    primeros 8 bytes de HMAC-SHA256(clave, "verificador-clave-v1"), en hex.
//
// Al leer, PRIMERO se verifica la etiqueta HMAC de todo el archivo y solo después se descifra.

using System.Security.Cryptography;
using System.Text;

namespace MeaxVault;

public static class FormatoFgs
{
    public const string Extension = ".fgs";

    private static readonly byte[] Magia = "CIFR"u8.ToArray();
    private const byte VersionActual = 2;
    private const int LargoId = 8;
    private const int LargoSalt = 32;
    private const int LargoIv = 16;
    private const int LargoTag = 32;
    private const int LargoEncabezadoV1 = 4 + 1 + LargoSalt + LargoIv;            // 53
    private const int LargoEncabezadoV2 = 4 + 1 + LargoId + LargoSalt + LargoIv;  // 61
    private const int TamBloque = 1024 * 1024;

    /// <summary>Id público (16 hex) de una clave. No revela la clave.</summary>
    public static string IdClave(byte[] clave)
    {
        var mac = HMACSHA256.HashData(clave, "verificador-clave-v1"u8.ToArray());
        return Convert.ToHexString(mac, 0, LargoId).ToLowerInvariant();
    }

    public sealed record Encabezado(int Version, string? IdClave, byte[] Bytes, byte[] Salt, byte[] Iv, long LargoCifrado);

    // ------------------------------------------------------------------ cifrar

    /// <summary>Cifra <paramref name="origen"/> y escribe el .fgs (v2) en <paramref name="destino"/>.</summary>
    public static async Task CifrarAsync(Stream origen, Stream destino, byte[] clave, CancellationToken ct = default)
    {
        var salt = RandomNumberGenerator.GetBytes(LargoSalt);
        var iv = RandomNumberGenerator.GetBytes(LargoIv);
        var encabezado = new byte[LargoEncabezadoV2];
        Magia.CopyTo(encabezado, 0);
        encabezado[4] = VersionActual;
        Convert.FromHexString(IdClave(clave)).CopyTo(encabezado, 5);
        salt.CopyTo(encabezado, 5 + LargoId);
        iv.CopyTo(encabezado, 5 + LargoId + LargoSalt);

        var (claveEnc, claveMac) = ClavesArchivo(clave, salt);
        try
        {
            using var hmac = IncrementalHash.CreateHMAC(HashAlgorithmName.SHA256, claveMac);
            await destino.WriteAsync(encabezado, ct).ConfigureAwait(false);
            hmac.AppendData(encabezado);

            using var aes = NuevoAes(claveEnc, iv);
            using var cifrador = aes.CreateEncryptor();
            var conMac = new FlujoConHmac(destino, hmac);
            var cs = new CryptoStream(conMac, cifrador, CryptoStreamMode.Write, leaveOpen: true);
            await using (cs.ConfigureAwait(false))
            {
                await origen.CopyToAsync(cs, TamBloque, ct).ConfigureAwait(false);
                await cs.FlushFinalBlockAsync(ct).ConfigureAwait(false);
            }

            await destino.WriteAsync(hmac.GetHashAndReset(), ct).ConfigureAwait(false);
            await destino.FlushAsync(ct).ConfigureAwait(false);
        }
        finally
        {
            CryptographicOperations.ZeroMemory(claveEnc);
            CryptographicOperations.ZeroMemory(claveMac);
        }
    }

    // ------------------------------------------------------------------ leer

    /// <summary>Lee y valida el encabezado (no necesita clave). El stream debe permitir Seek.</summary>
    public static async Task<Encabezado> LeerEncabezadoAsync(Stream s, CancellationToken ct = default)
    {
        if (!s.CanSeek) throw new ArgumentException("MEAX Vault: se necesita un stream con Seek.", nameof(s));
        if (s.Length < 5) throw new InvalidDataException("No es un archivo cifrado válido (tamaño incorrecto).");
        s.Position = 0;
        var inicio = new byte[5];
        await s.ReadExactlyAsync(inicio, ct).ConfigureAwait(false);
        if (!inicio.AsSpan(0, 4).SequenceEqual(Magia)) throw new InvalidDataException("No es un archivo cifrado por MEAX Vault.");

        int version = inicio[4];
        int largo = version switch
        {
            1 => LargoEncabezadoV1,
            2 => LargoEncabezadoV2,
            _ => throw new InvalidDataException($"Versión de formato no soportada: {version}."),
        };
        long largoCifrado = s.Length - largo - LargoTag;
        if (largoCifrado < 16 || largoCifrado % 16 != 0) throw new InvalidDataException("No es un archivo cifrado válido (tamaño incorrecto).");

        var bytes = new byte[largo];
        s.Position = 0;
        await s.ReadExactlyAsync(bytes, ct).ConfigureAwait(false);
        int p = 5;
        string? id = null;
        if (version >= 2)
        {
            id = Convert.ToHexString(bytes, p, LargoId).ToLowerInvariant();
            p += LargoId;
        }
        return new Encabezado(version, id, bytes, bytes[p..(p + LargoSalt)], bytes[(p + LargoSalt)..(p + LargoSalt + LargoIv)], largoCifrado);
    }

    /// <summary>Verifica la etiqueta HMAC de todo el archivo sin descifrar. Lanza CryptographicException si no corresponde.</summary>
    public static async Task<Encabezado> VerificarAsync(Stream s, byte[] clave, CancellationToken ct = default)
    {
        var e = await LeerEncabezadoAsync(s, ct).ConfigureAwait(false);
        if (e.IdClave is not null)
        {
            var usada = IdClave(clave);
            if (e.IdClave != usada)
                throw new CryptographicException($"El archivo es de otra clave (id {e.IdClave}); la clave usada es {usada}.");
        }

        var (claveEnc, claveMac) = ClavesArchivo(clave, e.Salt);
        CryptographicOperations.ZeroMemory(claveEnc);
        try
        {
            using var hmac = IncrementalHash.CreateHMAC(HashAlgorithmName.SHA256, claveMac);
            hmac.AppendData(e.Bytes);
            var buffer = new byte[(int)Math.Min(TamBloque, e.LargoCifrado)];
            s.Position = e.Bytes.Length;
            for (long resta = e.LargoCifrado; resta > 0;)
            {
                int n = (int)Math.Min(buffer.Length, resta);
                await s.ReadExactlyAsync(buffer.AsMemory(0, n), ct).ConfigureAwait(false);
                hmac.AppendData(buffer, 0, n);
                resta -= n;
            }
            var etiqueta = new byte[LargoTag];
            await s.ReadExactlyAsync(etiqueta, ct).ConfigureAwait(false);
            if (!CryptographicOperations.FixedTimeEquals(hmac.GetHashAndReset(), etiqueta))
                throw new CryptographicException("Etiqueta inválida: la clave no corresponde o el archivo fue modificado.");
            return e;
        }
        finally
        {
            CryptographicOperations.ZeroMemory(claveMac);
        }
    }

    /// <summary>
    /// Verifica el archivo completo y devuelve un stream que descifra al leer (nada en claro en disco).
    /// El stream devuelto es dueño de <paramref name="s"/>: al cerrarlo se cierra también <paramref name="s"/>.
    /// </summary>
    public static async Task<Stream> AbrirDescifradoAsync(Stream s, byte[] clave, CancellationToken ct = default)
    {
        var e = await VerificarAsync(s, clave, ct).ConfigureAwait(false);
        var (claveEnc, claveMac) = ClavesArchivo(clave, e.Salt);
        CryptographicOperations.ZeroMemory(claveMac);
        Aes aes;
        try { aes = NuevoAes(claveEnc, e.Iv); }
        finally { CryptographicOperations.ZeroMemory(claveEnc); }

        s.Position = e.Bytes.Length;
        var cs = new CryptoStream(new FlujoAcotado(s, e.LargoCifrado), aes.CreateDecryptor(), CryptoStreamMode.Read, leaveOpen: false);
        return new FlujoDescifrado(cs, aes);
    }

    /// <summary>Descifra todo el archivo hacia <paramref name="destino"/> (verifica antes de escribir).</summary>
    public static async Task DescifrarAsync(Stream origen, Stream destino, byte[] clave, CancellationToken ct = default)
    {
        var lector = await AbrirDescifradoAsync(new FlujoSinCerrar(origen), clave, ct).ConfigureAwait(false);
        await using (lector.ConfigureAwait(false))
        {
            await lector.CopyToAsync(destino, TamBloque, ct).ConfigureAwait(false);
        }
    }

    // ------------------------------------------------------------------ internos

    private static (byte[] Enc, byte[] Mac) ClavesArchivo(byte[] clave, byte[] salt)
    {
        var prk = HMACSHA256.HashData(salt, clave);
        try
        {
            return (HMACSHA256.HashData(prk, Etiqueta("cifrado-archivo-v1 enc")),
                    HMACSHA256.HashData(prk, Etiqueta("cifrado-archivo-v1 mac")));
        }
        finally
        {
            CryptographicOperations.ZeroMemory(prk);
        }
    }

    private static byte[] Etiqueta(string texto)
    {
        var b = Encoding.ASCII.GetBytes(texto);
        Array.Resize(ref b, b.Length + 1);
        b[^1] = 1;
        return b;
    }

    private static Aes NuevoAes(byte[] clave, byte[] iv)
    {
        var aes = Aes.Create();
        aes.Mode = CipherMode.CBC;
        aes.Padding = PaddingMode.PKCS7;
        aes.Key = clave;
        aes.IV = iv;
        return aes;
    }

    /// <summary>Escribe al destino y a la vez alimenta el HMAC (encrypt-then-MAC).</summary>
    private sealed class FlujoConHmac(Stream destino, IncrementalHash hmac) : Stream
    {
        public override bool CanRead => false;
        public override bool CanSeek => false;
        public override bool CanWrite => true;
        public override long Length => throw new NotSupportedException();
        public override long Position { get => throw new NotSupportedException(); set => throw new NotSupportedException(); }
        public override void Flush() => destino.Flush();
        public override Task FlushAsync(CancellationToken ct) => destino.FlushAsync(ct);
        public override int Read(byte[] buffer, int offset, int count) => throw new NotSupportedException();
        public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
        public override void SetLength(long value) => throw new NotSupportedException();

        public override void Write(byte[] buffer, int offset, int count) => Write(buffer.AsSpan(offset, count));

        public override void Write(ReadOnlySpan<byte> buffer)
        {
            hmac.AppendData(buffer);
            destino.Write(buffer);
        }

        public override Task WriteAsync(byte[] buffer, int offset, int count, CancellationToken ct)
            => WriteAsync(buffer.AsMemory(offset, count), ct).AsTask();

        public override ValueTask WriteAsync(ReadOnlyMemory<byte> buffer, CancellationToken ct = default)
        {
            hmac.AppendData(buffer.Span);
            return destino.WriteAsync(buffer, ct);
        }
    }

    /// <summary>Ventana de solo lectura de <c>largo</c> bytes desde la posición actual. Cierra el stream base.</summary>
    private sealed class FlujoAcotado(Stream baseStream, long largo) : Stream
    {
        private long _resta = largo;

        public override bool CanRead => true;
        public override bool CanSeek => false;
        public override bool CanWrite => false;
        public override long Length => throw new NotSupportedException();
        public override long Position { get => throw new NotSupportedException(); set => throw new NotSupportedException(); }
        public override void Flush() { }
        public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
        public override void SetLength(long value) => throw new NotSupportedException();
        public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();

        public override int Read(byte[] buffer, int offset, int count) => Read(buffer.AsSpan(offset, count));

        public override int Read(Span<byte> buffer)
        {
            if (_resta <= 0) return 0;
            int n = baseStream.Read(buffer[..(int)Math.Min(buffer.Length, _resta)]);
            _resta -= n;
            return n;
        }

        public override Task<int> ReadAsync(byte[] buffer, int offset, int count, CancellationToken ct)
            => ReadAsync(buffer.AsMemory(offset, count), ct).AsTask();

        public override async ValueTask<int> ReadAsync(Memory<byte> buffer, CancellationToken ct = default)
        {
            if (_resta <= 0) return 0;
            int n = await baseStream.ReadAsync(buffer[..(int)Math.Min(buffer.Length, _resta)], ct).ConfigureAwait(false);
            _resta -= n;
            return n;
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing) baseStream.Dispose();
            base.Dispose(disposing);
        }

        public override async ValueTask DisposeAsync()
        {
            await baseStream.DisposeAsync().ConfigureAwait(false);
            await base.DisposeAsync().ConfigureAwait(false);
        }
    }

    /// <summary>Stream que descifra al leer; al cerrarse libera el AES y el archivo.</summary>
    private sealed class FlujoDescifrado(CryptoStream cs, Aes aes) : Stream
    {
        public override bool CanRead => true;
        public override bool CanSeek => false;
        public override bool CanWrite => false;
        public override long Length => throw new NotSupportedException();
        public override long Position { get => throw new NotSupportedException(); set => throw new NotSupportedException(); }
        public override void Flush() { }
        public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
        public override void SetLength(long value) => throw new NotSupportedException();
        public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
        public override int Read(byte[] buffer, int offset, int count) => cs.Read(buffer, offset, count);
        public override int Read(Span<byte> buffer) => cs.Read(buffer);
        public override Task<int> ReadAsync(byte[] buffer, int offset, int count, CancellationToken ct) => cs.ReadAsync(buffer, offset, count, ct);
        public override ValueTask<int> ReadAsync(Memory<byte> buffer, CancellationToken ct = default) => cs.ReadAsync(buffer, ct);

        protected override void Dispose(bool disposing)
        {
            if (disposing) { cs.Dispose(); aes.Dispose(); }
            base.Dispose(disposing);
        }

        public override async ValueTask DisposeAsync()
        {
            await cs.DisposeAsync().ConfigureAwait(false);
            aes.Dispose();
            await base.DisposeAsync().ConfigureAwait(false);
        }
    }

    /// <summary>Envoltura que no cierra el stream del llamador (para DescifrarAsync).</summary>
    private sealed class FlujoSinCerrar(Stream s) : Stream
    {
        public override bool CanRead => s.CanRead;
        public override bool CanSeek => s.CanSeek;
        public override bool CanWrite => false;
        public override long Length => s.Length;
        public override long Position { get => s.Position; set => s.Position = value; }
        public override void Flush() { }
        public override int Read(byte[] buffer, int offset, int count) => s.Read(buffer, offset, count);
        public override int Read(Span<byte> buffer) => s.Read(buffer);
        public override Task<int> ReadAsync(byte[] buffer, int offset, int count, CancellationToken ct) => s.ReadAsync(buffer, offset, count, ct);
        public override ValueTask<int> ReadAsync(Memory<byte> buffer, CancellationToken ct = default) => s.ReadAsync(buffer, ct);
        public override long Seek(long offset, SeekOrigin origin) => s.Seek(offset, origin);
        public override void SetLength(long value) => throw new NotSupportedException();
        public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
    }
}
