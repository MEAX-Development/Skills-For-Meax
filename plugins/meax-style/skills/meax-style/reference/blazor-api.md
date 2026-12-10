# API de Vimo.Blazor 1.0.0

Generado por `scripts/Update-DesdeVimo.ps1` (reflexión sobre el paquete). No editar a mano.
Los componentes de captura (`VmInput*`, `VmSelect`, `VmCheck`, `VmTextArea`) van dentro de `EditForm` con `@bind-Value`.

| Tipo | Parámetros |
|---|---|
| `IVmConfirm` | AskAsync() |
| `IVmToast` | SuccessAsync(), InfoAsync(), WarningAsync(), DangerAsync() |
| `VmAlert` | Status: VmStatus · Title: String · Icon: String · Live: Boolean · Class: String · ChildContent: RenderFragment |
| `VmAssets` | Part: VmAssetsPart · Grid: Boolean · Charts: Boolean · Select: Boolean · Sortable: Boolean · Signature: Boolean · Files: Boolean · Agenda: Boolean · Lang: String |
| `VmAssetsPart` (enum) | Head, Scripts |
| `VmBadge` | Status: VmStatus · Class: String · ChildContent: RenderFragment |
| `VmButton` | Variant: VmVariant · Tone: VmTone · Size: VmSize · Icon: String · Loading: Boolean · Disabled: Boolean · Type: String · Href: String · AriaLabel: String · Confirm: String · ConfirmText: String · ConfirmOk: String · OnClick: EventCallback<MouseEventArgs> · ChildContent: RenderFragment |
| `VmCard` | Title: String · Subtitle: String · HeadingLevel: Int32 · Href: String · Flat: Boolean · Class: String · Actions: RenderFragment · ChildContent: RenderFragment · Footer: RenderFragment |
| `VmChart` | Id: String · Type: String · Categories: IReadOnlyList<String> · Series: IReadOnlyList<VmChartSeries> · Values: IReadOnlyList<Double> · Unit: String · Status: Boolean · Goal: Nullable<Double> · Height: Nullable<Int32> · Label: String |
| `VmCheck` | ChildContent: RenderFragment · Label: String · Hint: String · Optional: Boolean · FieldClass: String · Value: Boolean · ValueChanged: EventCallback<Boolean> · ValueExpression: Expression<Func<Boolean>> · DisplayName: String |
| `VmConfirmType` (enum) | Primary, Danger, Success |
| `VmCount` | Value: Int32 · Label: String · Muted: Boolean · ShowZero: Boolean |
| `VmDateRange` | Legend: String · From: Nullable<DateOnly> · FromChanged: EventCallback<Nullable<DateOnly>> · To: Nullable<DateOnly> · ToChanged: EventCallback<Nullable<DateOnly>> · OnChange: EventCallback<ValueTuple<Nullable<DateOnly>,Nullable<DateOnly>,Boolean>> · Presets: Boolean · FromLabel: String · ToLabel: String · Today: Nullable<DateOnly> · Class: String |
| `VmEmptyState` | Title: String · Text: String · Icon: String · Search: Boolean · Class: String · Actions: RenderFragment |
| `VmGrid` | Id: String · Columns: IReadOnlyList<VmGridColumn> · Items: IEnumerable<TItem> · Label: String · LabelKey: String · RowId: String · PageSize: Int32 · PageSizes: Int32[] · Selection: Boolean · Search: Boolean · Export: Boolean · FileName: String · Cells: Boolean · SheetName: String · Height: String · OnAction: EventCallback<VmGridActionArgs> |
| `VmIcon` | Name: String · Size: Int32 · StrokeWidth: Nullable<Double> · Class: String · Label: String |
| `VmInputBase` | Label: String · Hint: String · Optional: Boolean · FieldClass: String · Value: TValue · ValueChanged: EventCallback<TValue> · ValueExpression: Expression<Func<TValue>> · DisplayName: String |
| `VmInputDate` | PickLabel: String · Label: String · Hint: String · Optional: Boolean · FieldClass: String · Value: TValue · ValueChanged: EventCallback<TValue> · ValueExpression: Expression<Func<TValue>> · DisplayName: String |
| `VmInputNumber` | Label: String · Hint: String · Optional: Boolean · FieldClass: String · Value: TValue · ValueChanged: EventCallback<TValue> · ValueExpression: Expression<Func<TValue>> · DisplayName: String |
| `VmInputText` | Type: String · Immediate: Boolean · Label: String · Hint: String · Optional: Boolean · FieldClass: String · Value: String · ValueChanged: EventCallback<String> · ValueExpression: Expression<Func<String>> · DisplayName: String |
| `VmModal` | Id: String · Title: String · Subtitle: String · Size: VmModalSize · Static: Boolean · DirtyCheck: Boolean · Scroll: Boolean · Class: String · ChildContent: RenderFragment · Footer: RenderFragment |
| `VmModalSize` (enum) | Small, Medium, Large |
| `VmNav` | Name: String · Label: String · ListLabel: String · HubHref: String · Class: String · ChildContent: RenderFragment · Footer: String · FooterContent: RenderFragment |
| `VmNavItem` | Href: String · Text: String · Icon: String · Count: Nullable<Int32> · CountLabel: String · Color: String · Bottom: Boolean · Match: NavLinkMatch · Class: String |
| `VmNavSection` | Label: String |
| `VmNotifications` | Id: String · Items: IReadOnlyList<VmNotification> · OnDismiss: EventCallback<String> · OnReadAll: EventCallback · Title: String · EmptyTitle: String · EmptyText: String |
| `VmPageHeader` | Title: String · Subtitle: String · Breadcrumbs: IReadOnlyList<VmBreadcrumb> · Class: String · ChildContent: RenderFragment |
| `VmSelect` | ChildContent: RenderFragment · Label: String · Hint: String · Optional: Boolean · FieldClass: String · Value: TValue · ValueChanged: EventCallback<TValue> · ValueExpression: Expression<Func<TValue>> · DisplayName: String |
| `VmShell` | Nav: RenderFragment · Top: RenderFragment · ChildContent: RenderFragment · MainClass: String · SkipText: String |
| `VmSize` (enum) | Normal, Small, Large |
| `VmStatus` (enum) | Neutral, Info, Success, Warning, Danger |
| `VmTextArea` | Label: String · Hint: String · Optional: Boolean · FieldClass: String · Value: String · ValueChanged: EventCallback<String> · ValueExpression: Expression<Func<String>> · DisplayName: String |
| `VmTimeline` | AriaLabel: String · Class: String · ChildContent: RenderFragment |
| `VmTimelineDay` | Label: String · HeadingLevel: Int32 · ChildContent: RenderFragment |
| `VmTimelineItem` | Status: VmStatus · Icon: String · Initials: String · Time: Nullable<DateTime> · TimeFormat: String · TimeText: String · Note: String · Files: RenderFragment · ChildContent: RenderFragment |
| `VmTone` (enum) | None, Success, Danger |
| `VmTopBar` | System: String · Department: String · Icon: String · Color: String · Search: String · SearchChanged: EventCallback<String> · SearchPlaceholder: String · SearchLabel: String · ShowPlanta: Boolean · ShowTheme: Boolean · PlantaTitle: String · Class: String · ChildContent: RenderFragment |
| `VmUserMenu` | Name: String · Number: String · Initials: String · OnSignOut: EventCallback · OnProfile: EventCallback · OnLanguageChanged: EventCallback<String> |
| `VmVariant` (enum) | Primary, Secondary, Tonal, Ghost, Success, Danger |
