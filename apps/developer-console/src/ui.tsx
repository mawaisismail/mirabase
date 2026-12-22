import { createElement, Fragment, useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react"

import { ApiError, CAPABILITIES, type Capability, type Page } from "./api.ts"
import { routeEntry, type RoutePath } from "./routes.ts"
import { formatDate, formatDateTime, formatTimestamp } from "./time.ts"
import { onColorSchemeChange, readTheme, toggleTheme, type ConsoleTheme } from "./color-scheme.ts"
import { htmlLang, joinNames, LANGUAGE_NAMES, LANGUAGES, lookup, sentenceGap, translator, useI18n, type Language, type Translate } from "./i18n.ts"
import FooterDither from "./FooterDither.tsx"
import { ConsoleLockup } from "./product-lockup.tsx"
import { PANEL_ICONS, pixelIconPath, sectionIconPath, type PanelIconName, type SectionIconName } from "./section-icons.ts"
import { privacyUrlFor } from "./signup-agreement.ts"
import { announceNavigation, pushAddress } from "./nav.ts"
import { leaveBlocked } from "./unsaved.ts"

const PRIVACY_URL_CONFIGURED = import.meta.env.VITE_MIRABASE_PRIVACY_URL as string | undefined
const DOCS_ORIGIN = (import.meta.env.VITE_MIRABASE_DOCS_ORIGIN as string | undefined ?? "https://mirabase.io").replace(/(?<!\/)\/+$/u, "")

/**
 * mirabase.io's path prefix for pages written in a language: none for English, `/zh` for Chinese. The docs and the blog
 * have no Spanish, so a Spanish console links to their English pages (`siteUrl` has the Spanish home page).
 */
function writtenPrefix(language: Language): string {
  return language === "zh" ? "/zh" : ""
}

/** 文档站的地址。开发者站 起英文不带前缀、中文在 `/zh` 下（原来是英文 `/en`、中文不带前缀）。 */
export function docsUrl(language: Language, path = ""): string {
  return `${DOCS_ORIGIN}${writtenPrefix(language)}/developers${path}`
}

/** mirabase.io's blog in this language (English for Spanish: the blog has no Spanish). */
export function blogUrl(language: Language): string {
  return `${DOCS_ORIGIN}${writtenPrefix(language)}/blog`
}

/**
 * A reference page of the open-source repository's `docs/`, such as `configuration.md#optional-layers`. The developer
 * docs on mirabase.io link the same files for settings of a self-hosted engine; they have no page of their own for
 * them (and `/docs/*` on mirabase.io is only a redirect to the docs home, which drops the page).
 *
 * `main`, not the running engine's release tag: the settings these links name (the optional layers) first appear after
 * 0.11.3, so no released tag has the section yet, and the local console does not know the engine's version (only the
 * CLI's). The public `main` has the section once the repository's next public sync carries it.
 */
export function repoDocUrl(file: string): string {
  return `https://github.com/mirabase/mirabase/blob/main/docs/${file}`
}

/** 文案里用反引号包起来的片段渲染成行内代码，其余原样。 */
export function Rich({ text }: { readonly text: string }) {
  // 片段作为位置参数传进去：它们是一段固定文案切出来的，不是会增删的列表，用不着 key。
  const parts = text.split("`").map((part, index) => (index % 2 === 1 ? createElement("code", { className: "inline-code" }, part) : part))
  return createElement(Fragment, null, ...parts)
}

/** 能力写成界面上的名称，不写接口里的代码；六项全有时只说“全部能力”。 */
export function capabilityNames(capabilities: readonly Capability[], language: Language, t: Translate): string {
  if (CAPABILITIES.every((capability) => capabilities.includes(capability))) return t("keys.allCapabilities")
  return joinNames(capabilities.map((capability) => lookup(language, `cap.${capability}`, capability)), language)
}

/** The name of one capability for a sentence ("Write files"), or "Unknown" for a code the console does not know. */
function capabilityName(capability: string, language: Language): string {
  return lookup(language, `cap.${capability}`, lookup(language, "common.unknown", "Unknown"))
}

/** The capability a 403 names: the envelope's `required_capability`, else the one the engine's message names. */
function requiredCapabilityOf(error: ApiError): string | undefined {
  if (error.requiredCapability !== undefined) return error.requiredCapability
  return /lacks ([a-z]+:[a-z]+)/u.exec(error.message)?.[1]
}

/** The `error.status.*` sentence for a status the code has no sentence of its own for. */
function statusKey(status: number): string {
  if (status === 400 || status === 422) return "error.status.400"
  if (status === 401 || status === 403 || status === 404 || status === 409 || status === 413) return `error.status.${String(status)}`
  if (status === 429) return "error.rate_limited"
  if (status >= 500) return "error.status.5xx"
  return "error.unexpected"
}

/**
 * One short translated sentence for any error, never the server's own text:
 * 1. an API error whose code has an `error.<code>` sentence;
 * 2. a 403 from a capability check: "This action requires the Write files capability.";
 * 3. otherwise by status (`error.status.*`); a network failure says to check the connection;
 * 4. a runtime fault (a bug) says so plainly. An `Error` the console throws on purpose already carries translated text.
 * The raw message goes to `console.debug` only.
 */
export function errorText(error: unknown, language: Language): string {
  if (error instanceof ApiError) {
    const own = lookup(language, `error.${error.code}`, "")
    if (own !== "" && !(error.status === 403 && error.code === "forbidden" && requiredCapabilityOf(error) !== undefined)) return own
    debugError(error)
    if (error.status === 403) {
      const capability = requiredCapabilityOf(error)
      if (capability !== undefined) return translator(language)("error.capability", { capability: capabilityName(capability, language) })
    }
    // Only a failed fetch is a network failure; other status-0 errors (a job, an upload) fall through.
    if (error.status === 0 && error.code === "network_error") return lookup(language, "error.network_error", "Could not reach Mirabase. Check your connection.")
    return lookup(language, statusKey(error.status), lookup(language, "error.unexpected", ""))
  }
  // A runtime fault in the page ("Cannot read properties of undefined") is a bug, not something the reader can act on.
  if (isRuntimeFault(error)) {
    debugError(error)
    return lookup(language, "error.unexpected", "Something went wrong. Reload the page and try again.")
  }
  return error instanceof Error ? error.message : String(error)
}

function debugError(error: unknown): void {
  if (typeof console !== "undefined") console.debug("[mirabase console]", error)
}

/**
 * The API's code when the sentence came from the status fallback (a code the console has no sentence for), so the
 * reader can quote it to support; undefined otherwise.
 */
export function errorCodeOf(error: unknown, language: Language = "en"): string | undefined {
  if (!(error instanceof ApiError) || error.status === 0) return undefined
  if (lookup(language, `error.${error.code}`, "") !== "") return undefined
  if (error.status === 403 && requiredCapabilityOf(error) !== undefined) return undefined
  return error.code === "unexpected_response" ? undefined : error.code
}

export function useErrorText(): (error: unknown) => string {
  const { language } = useI18n()
  return useCallback((error: unknown) => errorText(error, language), [language])
}

/** The JavaScript engine's own error types: their text comes from the runtime, never from Mirabase. */
function isRuntimeFault(error: unknown): boolean {
  return error instanceof TypeError || error instanceof ReferenceError || error instanceof RangeError || error instanceof SyntaxError
}

/**
 * An error line. Give it `error` (the caught value) to have the sentence chosen here, with the API's code at the end
 * when the sentence is only the status's ("Error code: quota_kind"); or give it text as children. With both, the text
 * goes first: it names what failed, and the error says why.
 */
export function ErrorNote({ children, error }: { readonly children?: ReactNode; readonly error?: unknown }) {
  const { t, language } = useI18n()
  if (error !== undefined && error !== null && error !== "") {
    const code = errorCodeOf(error, language)
    return (
      <p className="note note-error" role="alert">
        {children !== undefined && children !== null && children !== false && children !== "" && <>{children}{sentenceGap(language)}</>}
        {typeof error === "string" ? error : errorText(error, language)}
        {code !== undefined && <> <span className="error-code">{t("error.codeLine", { code })}</span></>}
      </p>
    )
  }
  return children === undefined || children === "" || children === null || children === false ? null : <p className="note note-error" role="alert">{children}</p>
}

/** A section or page that could not be read: the sentence as the title and a quiet Retry. */
export function ErrorState({ error, onRetry }: { readonly error: unknown; readonly onRetry?: (() => void) | undefined }) {
  const { t, language } = useI18n()
  const code = errorCodeOf(error, language)
  return (
    <StateBlock
      tone="error" title={typeof error === "string" ? error : errorText(error, language)}
      action={onRetry === undefined ? undefined : <button type="button" className="button button-quiet" onClick={onRetry}>{t("common.retry")}</button>}
    >
      {code === undefined ? undefined : t("error.codeLine", { code })}
    </StateBlock>
  )
}

export function CopyButton({ value, label, primary = false }: { readonly value: string; readonly label?: string; readonly primary?: boolean }) {
  const { t } = useI18n()
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle")
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => { clearTimeout(timer.current) }, [])
  const copy = async () => {
    let next: "copied" | "failed" = "copied"
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      // 剪贴板被浏览器拦了：说出来，别让按钮看着像成功了。
      next = "failed"
    }
    setState(next)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => { setState("idle") }, 2000)
  }
  return (
    <button type="button" className={primary ? "button button-small button-primary copy" : "button button-small copy"} data-state={state} onClick={() => { void copy() }} aria-live="polite">
      {state === "copied" ? t("common.copied") : state === "failed" ? t("common.copyFailed") : (label ?? t("common.copy"))}
    </button>
  )
}

/** `wrap`：一整行不能断的内容（Key 明文）折行显示，不让用户横向滚动去找结尾。 */
export function CodeBlock({ code, label, wrap = false }: { readonly code: string; readonly label: string; readonly wrap?: boolean }) {
  return (
    <div className={wrap ? "code code-wrap" : "code"}>
      <div className="code-bar">
        <span>{label}</span>
        <CopyButton value={code} />
      </div>
      <pre tabIndex={0}><code>{code}</code></pre>
    </div>
  )
}

/** 进入确认后这么久之内的点击不算数：按住回车时键盘会连发，第二下不能直接把动作确认掉。 */
export const CONFIRM_GUARD_MS = 350

/**
 * 第一下变成确认，再点才动手：这些动作不可撤销，弹窗又太重。
 *
 * 键盘焦点跟着走：进入确认时落到确认按钮上，取消或做完后回到原按钮；这一行做完就没了（吊销）时落到正文。
 * 不这样的话原按钮被换掉，焦点掉回 `<body>`，键盘用户要从页面开头重新找。
 */
export function ConfirmButton({ label, confirmLabel, onConfirm, danger = false, disabled = false, onArmedChange, consequence }: {
  readonly label: string
  /** One muted line beside the armed buttons (under them on a phone): what confirming does ("This cannot be undone."). */
  readonly consequence?: string | undefined
  /** 确认按钮上写明确认的是什么（“确认吊销”），不只是“确认”。 */
  readonly confirmLabel?: string | undefined
  readonly onConfirm: () => Promise<void>
  readonly danger?: boolean
  readonly disabled?: boolean
  /** 进入、离开“等确认”时各叫一次：调用方要在旁边补一句后果时用。 */
  readonly onArmedChange?: (armed: boolean) => void
}) {
  const { t } = useI18n()
  const [armed, setArmedState] = useState(false)
  const [busy, setBusy] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const confirm = useRef<HTMLButtonElement>(null)
  const group = useRef<HTMLSpanElement>(null)
  const armedAt = useRef(0)
  const wasArmed = useRef(false)
  const setArmed = (next: boolean) => {
    setArmedState(next)
    onArmedChange?.(next)
  }
  useLayoutEffect(() => {
    if (armed) confirm.current?.focus()
    else if (wasArmed.current) trigger.current?.focus()
    wasArmed.current = armed
  }, [armed])
  // 确认之后这一行可能整个消失。卸载时焦点还在这组按钮里，就交给正文，不让它掉回 <body>。
  useLayoutEffect(() => () => {
    const focused = document.activeElement
    if (focused !== null && (focused === trigger.current || group.current?.contains(focused) === true)) document.getElementById("main")?.focus()
  }, [])
  const run = async () => {
    if (Date.now() - armedAt.current < CONFIRM_GUARD_MS) return
    setBusy(true)
    try {
      await onConfirm()
    } finally {
      setBusy(false)
      setArmed(false)
    }
  }
  if (!armed) {
    return (
      <button
        ref={trigger} type="button" className={danger ? "button button-danger-quiet button-small" : "button button-quiet button-small"} disabled={disabled}
        onClick={() => { armedAt.current = Date.now(); setArmed(true) }}
      >
        {label}
      </button>
    )
  }
  return (
    <span
      className="confirm" ref={group} role="group" aria-label={label}
      onKeyDown={(event) => { if (event.key === "Escape" && !busy) { event.stopPropagation(); setArmed(false) } }}
    >
      <button
        ref={confirm}
        type="button"
        className={`button button-small ${danger ? "button-danger" : "button-primary"}`}
        disabled={busy}
        onClick={() => { void run() }}
      >
        {confirmLabel ?? t("common.confirm")}
      </button>
      <button type="button" className="button button-quiet button-small" disabled={busy} onClick={() => { setArmed(false) }}>
        {t("common.cancel")}
      </button>
      {consequence !== undefined && consequence !== "" && <span className="confirm-consequence">{consequence}</span>}
    </span>
  )
}

/**
 * 只显示一次的东西（Key 明文、邀请链接）。出现时把焦点放到标题上：读屏会念出来，键盘从这里往下走就是复制按钮；
 * 窄屏上面板在页面顶部而触发它的按钮在底部，聚焦也把它带进视野。
 */
export function RevealPanel({ title, children }: { readonly title: ReactNode; readonly children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null)
  const id = useId()
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    heading.current?.scrollIntoView?.({ block: "nearest" })
  }, [])
  return (
    <section className="panel panel-accent reveal" aria-labelledby={id}>
      <h2 id={id} ref={heading} tabIndex={-1}>{title}</h2>
      {children}
    </section>
  )
}

/** 表格里只放按钮的那一列：表头看不见，读屏读得到。 */
export function ActionsHeader() {
  const { t } = useI18n()
  return <th className="col-actions"><span className="visually-hidden">{t("common.actions")}</span></th>
}

export type PagedList<T> = {
  readonly items: readonly T[]
  readonly loading: boolean
  readonly error: string
  readonly hasMore: boolean
  readonly loadMore: () => void
  readonly reload: () => void
}

/** 列表都是 `{data, next_cursor}`。`load` 要稳定：用 `useCallback` 或模块级函数。 */
export function usePagedList<T>(load: (cursor?: string) => Promise<Page<T>>): PagedList<T> {
  const errorText = useErrorText()
  const [items, setItems] = useState<readonly T[]>([])
  const [cursor, setCursor] = useState<string | undefined>(undefined)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const generation = useRef(0)

  const fetchPage = useCallback(async (from: string | undefined) => {
    generation.current += 1
    const mine = generation.current
    setLoading(true)
    setError("")
    try {
      const page = await load(from)
      if (mine !== generation.current) return
      setItems((current) => (from === undefined ? page.data : [...current, ...page.data]))
      setCursor(page.next_cursor)
    } catch (caught) {
      if (mine === generation.current) setError(errorText(caught))
    } finally {
      if (mine === generation.current) setLoading(false)
    }
  }, [load, errorText])

  useEffect(() => { void fetchPage(undefined) }, [fetchPage])

  return {
    items,
    loading,
    error,
    hasMore: cursor !== undefined,
    loadMore: () => { void fetchPage(cursor) },
    reload: () => { void fetchPage(undefined) },
  }
}

export function ListFooter({ list }: { readonly list: PagedList<unknown> }) {
  const { t } = useI18n()
  return (
    <>
      <ErrorNote>{list.error}</ErrorNote>
      {list.error !== "" && <button type="button" className="button button-quiet" onClick={list.reload}>{t("common.retry")}</button>}
      {list.loading && <p className="muted" role="status">{t("common.loading")}</p>}
      {list.hasMore && !list.loading && (
        <button type="button" className="button button-quiet" onClick={list.loadMore}>{t("common.more")}</button>
      )}
    </>
  )
}

/** A link to a page of the developer docs on mirabase.io, in a new tab, marked with ↗. */
export function DocsLink({ path, children, className = "text-link" }: { readonly path?: string | undefined; readonly children: ReactNode; readonly className?: string }) {
  const { t, language } = useI18n()
  return (
    <a className={className} href={docsUrl(language, path)} target="_blank" rel="noopener noreferrer">
      {children}<span aria-hidden="true"> ↗</span><span className="visually-hidden">{t("site.newTab")}</span>
    </a>
  )
}

/**
 * The header of every signed-in page: the title, the Space it shows (Space-scoped pages), one line saying what the
 * page is for, ending in a link to its docs, and the page's actions on the right. Title, line and docs come from the
 * page's entry in `routes.ts`; `title` and `subtitle` override them only where an edition words the page differently
 * (the local edition's Members). `intro` is one sentence said before that line, in the same paragraph: the Overview puts
 * the product sentence there, the one the sign-in page says. The action slot is always drawn, so the content below does
 * not move when an action appears.
 */
export function PageHeader({ route, title, subtitle, intro, space, action }: {
  readonly route?: RoutePath | undefined
  readonly title?: string | undefined
  readonly subtitle?: string | undefined
  readonly intro?: string | undefined
  /** The Space meta row (`SpaceMeta` in `picker.tsx`), under the title. */
  readonly space?: ReactNode
  readonly action?: ReactNode
}) {
  const { t, language } = useI18n()
  const entry = route === undefined ? undefined : routeEntry(route)
  const heading = title ?? (entry === undefined ? "" : t(entry.label))
  const lead = subtitle ?? (entry === undefined ? undefined : t(entry.purpose))
  const docs = entry?.docs
  return (
    <header className="page-header">
      <div className="page-heading">
        <h1>{heading}</h1>
        {space !== undefined && space !== null && space !== false && <div className="page-meta-row">{space}</div>}
        {lead !== undefined && (
          <p className="lead">
            {intro !== undefined && <>{intro}{sentenceGap(language)}</>}
            {lead}
            {docs !== undefined && <>{sentenceGap(language)}<DocsLink path={docs}>{t("common.readDocs")}</DocsLink></>}
          </p>
        )}
      </div>
      <div className="page-actions">{action === false ? null : action}</div>
    </header>
  )
}

/**
 * The browser tab's title for this screen: "{page} · Mirabase Console", or "Mirabase Console" with no page. `null`
 * leaves the title to a screen drawn inside this one (the edition's frame around the shell).
 */
export function usePageTitle(page: string | null | undefined): void {
  const { t } = useI18n()
  useEffect(() => {
    if (page === null || typeof document === "undefined") return
    document.title = page === undefined || page === "" ? `${t("brand.product")} ${t("brand.console")}` : t("title.page", { page })
  }, [page, t])
}

/** 状态标签的几种状态。方块的形状跟着变（实心、半格、空心、叉），所以不只靠颜色；文字总在。 */
export type StatusTone = "ok" | "active" | "next" | "pending" | "warning" | "error"

/** 状态标签：一个 8px 方块加一个短词。用在清单的步骤、活动列表的结果上。 */
export function StatusLabel({ tone, children }: { readonly tone: StatusTone; readonly children: ReactNode }) {
  return <span className="status-label" data-tone={tone}><i aria-hidden="true" />{children}</span>
}

/** 骨架：加载时占住真实内容的位置。读屏不读它，加载中的说明由所在区块的 `aria-busy` 和状态文字给。 */
export function Skeleton({ width, height }: { readonly width?: number | string; readonly height?: number | string }) {
  return <span className="skeleton" aria-hidden="true" style={{ ...(width === undefined ? {} : { width }), ...(height === undefined ? {} : { height }) }} />
}

/**
 * 一页的读取落定之前的那一块占位。页面先在隐藏的容器里读，读完一起出现，
 * 不一段一段地冒出来、也不先画出来再收回去。
 */
export function PagePending({ rows = 3 }: { readonly rows?: number }) {
  return (
    <div className="page-pending" aria-hidden="true">
      <Skeleton width={120} height={16} />
      {Array.from({ length: rows }, (_unused, index) => <Skeleton key={index} height={28} />)}
      <Skeleton height={160} />
    </div>
  )
}

/**
 * 状态块：空、出错、权限受限共用。标题说发生了什么，正文说下一步能做什么，动作放右边（窄屏在下面）。
 * 出错用 `role="alert"`，其余是 `role="status"`。
 */
export function StateBlock({ tone = "empty", title, children, action, className }: {
  readonly tone?: "empty" | "error" | "limited"
  readonly title: string
  readonly children?: ReactNode
  readonly action?: ReactNode
  /** An extra class for a state block with its own role on a page (for example `get-started-empty`). */
  readonly className?: string
}) {
  return (
    <div className={className === undefined ? "state-block" : `state-block ${className}`} data-tone={tone} role={tone === "error" ? "alert" : "status"}>
      <i aria-hidden="true" />
      <div className="state-text">
        <p className="state-title">{title}</p>
        {children !== undefined && <p className="state-body">{children}</p>}
      </div>
      {action !== undefined && <div className="state-actions">{action}</div>}
    </div>
  )
}

/**
 * 图标按钮：正方形的线框按钮，名字写在 `aria-label` 和 `title` 上。进行中（`busy`）时不再触发，
 * 但不用 `disabled`：焦点留在按钮上，键盘用户不用回头找。
 */
/**
 * A ref for a sideways-scrolling table wrapper (`.table-scroll`): marks it `data-overflow` only while its content is
 * wider than it, so the right-edge fade is drawn only on a table that really scrolls.
 */
export function useOverflowMark(): (node: HTMLElement | null) => void {
  const observer = useRef<ResizeObserver | undefined>(undefined)
  return useCallback((node: HTMLElement | null) => {
    observer.current?.disconnect()
    observer.current = undefined
    if (node === null) return
    const mark = () => {
      if (node.scrollWidth > node.clientWidth + 1) node.setAttribute("data-overflow", "")
      else node.removeAttribute("data-overflow")
    }
    mark()
    if (typeof ResizeObserver === "undefined") return
    const watch = new ResizeObserver(mark)
    watch.observe(node)
    if (node.firstElementChild !== null) watch.observe(node.firstElementChild)
    observer.current = watch
  }, [])
}

export function IconButton({ label, busy = false, onClick, children }: {
  readonly label: string
  readonly busy?: boolean
  readonly onClick: () => void
  readonly children: ReactNode
}) {
  return (
    <button
      type="button" className="button button-quiet button-icon" aria-label={label} title={label}
      aria-busy={busy ? true : undefined} aria-disabled={busy ? true : undefined}
      onClick={() => { if (!busy) onClick() }}
    >
      {children}
    </button>
  )
}

/** 刷新：两段方角的弧线加箭头，线宽和地球标一样细。 */
export function RefreshMark() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" aria-hidden="true" focusable="false">
      <path d="M13.5 8a5.5 5.5 0 0 1-9.6 3.7M2.5 8a5.5 5.5 0 0 1 9.6-3.7" />
      <path d="M12.5 1.5v3h-3M3.5 14.5v-3h3" />
    </svg>
  )
}

export { formatAge, formatDate, formatDateTime, formatLogTime, formatMonth, formatTimestamp, formatUtcDay } from "./time.ts"

/** Kept for old callers: the same as `formatDate`. */
export function formatDay(value: string, language: Language): string {
  return formatDate(value, language)
}

/** A date-time in a table or card: the short form, with the full moment and zone one hover away. */
export function Time({ value, seconds = false }: { readonly value: string; readonly seconds?: boolean }) {
  const { language } = useI18n()
  return <time dateTime={value} title={formatTimestamp(value, language)}>{seconds ? formatTimestamp(value, language) : formatDateTime(value, language)}</time>
}

/** The language control is the globe alone, the same mark as in mirabase.io's top bar. */
function GlobeMark() {
  return (
    <svg viewBox="0 0 32 32" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="1" aria-hidden="true" focusable="false">
      <circle cx="16" cy="16" r="14.5" />
      <ellipse cx="16" cy="16" rx="6.5" ry="14.5" />
      <path d="M16 1.5v29M1.5 16h29M3.6 8.5h24.8M3.6 23.5h24.8" />
    </svg>
  )
}

/** mirabase.io's home page in this language: `/`, `/zh` or `/es`. */
export function siteUrl(language: Language): string {
  return `${DOCS_ORIGIN}${language === "en" ? "/" : `/${language}`}`
}

/** A link out of the console: a new tab, marked with an arrow, announced as such. */
function OutLink({ href, className, children }: { readonly href: string; readonly className?: string; readonly children: ReactNode }) {
  const { t } = useI18n()
  return (
    <a href={href} className={className} target="_blank" rel="noopener noreferrer">
      {children}<span className="topbar-out" aria-hidden="true">↗</span><span className="visually-hidden">{t("site.newTab")}</span>
    </a>
  )
}

/**
 * The console's own bar: the wordmark, a label saying where this is, and on the
 * right the two ways out, Docs and Website, each in a new tab. The site's page chips are gone: inside the app shell
 * they read as app navigation and "Overview" named two different pages. The look is still mirabase.io's (the same
 * wordmark, grey mono chips, the dashed rule once the page scrolls); the links are the console's.
 */
/** The button that shows or hides the navigation (`shell/Sidebar.tsx`); the boot frame holds its place with a grey one. */
export type TopbarNav =
  | { readonly expanded: boolean; readonly controls: string; readonly id: string; readonly apple: boolean; readonly onToggle: () => void }
  | "placeholder"

function NavToggle({ nav }: { readonly nav: TopbarNav }) {
  const { t } = useI18n()
  if (nav === "placeholder") return <span className="nav-toggle is-placeholder" aria-hidden="true"><PanelIcon name="list" /></span>
  const shortcut = nav.apple ? "⌘\\" : "Ctrl+\\"
  return (
    <button
      type="button" id={nav.id} className="nav-toggle" aria-expanded={nav.expanded} aria-controls={nav.controls}
      aria-label={t("nav.menu")} title={`${t("nav.menu")} (${shortcut})`} aria-keyshortcuts={nav.apple ? "Meta+\\" : "Control+\\"}
      onClick={nav.onToggle}
    >
      <PanelIcon name="list" />
    </button>
  )
}

function ThemeMark({ theme }: { readonly theme: ConsoleTheme }) {
  if (theme === "dark") {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="square" aria-hidden="true">
        <circle cx="8" cy="8" r="3" />
        <path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M12.6 3.4l-1.1 1.1M4.5 11.5l-1.1 1.1" />
      </svg>
    )
  }
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="square" aria-hidden="true">
      <path d="M12.8 10.1A5.2 5.2 0 0 1 5.9 3.2a5.5 5.5 0 1 0 6.9 6.9Z" />
    </svg>
  )
}

export function ThemeToggle() {
  const { t } = useI18n()
  const [theme, setTheme] = useState<ConsoleTheme>(readTheme)
  useEffect(() => onColorSchemeChange(() => { setTheme(readTheme()) }), [])
  const label = theme === "dark" ? t("nav.themeLight") : t("nav.themeDark")
  return (
    <button
      type="button"
      className="topbar-theme"
      onClick={() => { setTheme(toggleTheme()) }}
      aria-label={label}
      title={label}
      aria-pressed={theme === "light"}
    >
      <ThemeMark theme={theme} />
    </button>
  )
}

/**
 * The language menu: the globe opens a short list of the console's languages, each named in its own language
 * (English, 中文, Español), the current one checked. As on mirabase.io, a click on the globe only opens the list; a
 * second click on a language switches.
 *
 * A menu button: Enter, Space or the down arrow open it on the current language, the up arrow on the last one; the
 * arrows, Home and End move between the languages, Enter or Space chooses, Escape closes it and returns focus to the
 * globe, and Tab or a click outside closes it.
 */
export function LanguageMenu() {
  const { t, language, setLanguage } = useI18n()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const items = useRef<(HTMLButtonElement | null)[]>([])
  const [focusAt, setFocusAt] = useState<number | undefined>(undefined)
  const menuId = useId()

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (root.current !== null && !root.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener("pointerdown", outside)
    return () => { document.removeEventListener("pointerdown", outside) }
  }, [open])
  useEffect(() => {
    if (open && focusAt !== undefined) items.current[focusAt]?.focus()
  }, [open, focusAt])

  const current = Math.max(0, LANGUAGES.indexOf(language))
  const last = LANGUAGES.length - 1
  const show = (index: number) => {
    setFocusAt(index)
    setOpen(true)
  }
  const close = (refocus: boolean) => {
    setOpen(false)
    setFocusAt(undefined)
    if (refocus) button.current?.focus()
  }
  // The current language is passed on too: it takes back a choice whose messages are still being read
  // (`languageSwitcher`), so the console does not change after the person chose to stay.
  const choose = (next: Language) => {
    close(true)
    setLanguage(next)
  }
  const onMenuKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = items.current.findIndex((item) => item === document.activeElement)
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(true); return }
    if (event.key === "Tab") { close(false); return }
    const move = event.key === "ArrowDown" ? (at + 1) % LANGUAGES.length
      : event.key === "ArrowUp" ? (at - 1 + LANGUAGES.length) % LANGUAGES.length
        : event.key === "Home" ? 0
          : event.key === "End" ? last
            : undefined
    if (move === undefined) return
    event.preventDefault()
    setFocusAt(move)
    items.current[move]?.focus()
  }
  return (
    <div ref={root} className="language-menu" data-open={open || undefined}>
      <button
        ref={button} type="button" className="topbar-language"
        aria-label={t("nav.languageMenu")} title={t("nav.languageMenu")}
        aria-haspopup="menu" aria-expanded={open} aria-controls={open ? menuId : undefined}
        onClick={() => { if (open) close(false); else show(current) }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault()
            show(event.key === "ArrowUp" ? last : current)
          }
        }}
      >
        <GlobeMark />
      </button>
      {open && (
        <div id={menuId} className="language-menu-list" role="menu" aria-label={t("nav.languageMenu")} onKeyDown={onMenuKey}>
          {LANGUAGES.map((each, index) => (
            <button
              key={each} type="button" role="menuitemradio" tabIndex={-1}
              ref={(element) => { items.current[index] = element }}
              aria-checked={each === language} lang={htmlLang(each)}
              onClick={() => { choose(each) }}
            >
              <span className="language-menu-mark" aria-hidden="true" />
              <span>{LANGUAGE_NAMES[each]}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export type TopbarCommand = {
  readonly apple: boolean
  readonly onOpen: () => void
}

export function Topbar({ nav, command }: { readonly nav?: TopbarNav | undefined; readonly command?: TopbarCommand | undefined } = {}) {
  const { t, language } = useI18n()
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const update = () => { setScrolled(window.scrollY > 0) }
    update()
    window.addEventListener("scroll", update, { passive: true })
    return () => { window.removeEventListener("scroll", update) }
  }, [])
  return (
    <header className="topbar" data-scrolled={scrolled}>
      {nav !== undefined && <NavToggle nav={nav} />}
      {/* 字标回概览：在页面内换路由，不整页重载。带修饰键或非左键的点击照浏览器的来（新标签页打开）。 */}
      <a
        href="/" className="brand" aria-label={t("brand.home")}
        onClick={(event) => {
          if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
          event.preventDefault()
          if (leaveBlocked()) return
          if (location.pathname !== "/" || location.search !== "") pushAddress("/")
          announceNavigation()
          scrollTo(0, 0)
        }}
      >
        {/* 官网的产品字标写法：像素字标后接一块镂空 CONSOLE 的实心块。 */}
        <ConsoleLockup className="brand-lockup" />
      </a>
      <nav className="topbar-pages" aria-label={t("site.label")}>
        <OutLink href={docsUrl(language)} className="topbar-docs">{t("site.docs")}</OutLink>
        {/* Below 420px the Website link leaves the bar; it stays in the account sheet and the palette. */}
        <OutLink href={siteUrl(language)} className="topbar-website">{t("site.website")}</OutLink>
      </nav>
      <div className="topbar-actions">
        {command !== undefined && (
          <button
            type="button"
            className="topbar-cmd"
            onClick={command.onOpen}
            title={`${t("cmd.open")} (${command.apple ? "⌘K" : "Ctrl+K"})`}
            aria-keyshortcuts={command.apple ? "Meta+K" : "Control+K"}
          >
            <span>{t("cmd.jump")}</span>
            <kbd>{command.apple ? "⌘K" : "Ctrl K"}</kbd>
          </button>
        )}
        <ThemeToggle />
        <LanguageMenu />
      </div>
    </header>
  )
}

/**
 * What the console draws while the session is being read and a session probably exists (`signed-in-marker.ts`): the
 * app's own frame with grey blocks where the sidebar and the page will be. Not the sign-in frame: that one made every
 * full-page entry look like being signed out for a moment.
 */
export function BootShell() {
  const { t } = useI18n()
  return (
    <div className="app boot-shell">
      <Topbar nav="placeholder" />
      <div className="layout" aria-hidden="true">
        <div className="sidebar">
          {[2, 4, 6].map((rows, group) => (
            <div key={group} className="sidebar-group boot-group">
              <span className="skeleton boot-title" />
              {Array.from({ length: rows }, (_, row) => <span key={row} className="skeleton boot-link" />)}
            </div>
          ))}
        </div>
        <div className="content boot-content">
          <span className="skeleton boot-heading" />
          <span className="skeleton boot-line" />
          <span className="skeleton boot-block" />
        </div>
      </div>
      <p className="visually-hidden" role="status">{t("common.loading")}</p>
    </div>
  )
}

/**
 * 登录、条款、邀请、启动失败共用的外框：左边是字标、
 * 内容和页脚链接，右边是一整幅品牌图。窄屏只留左边。图是装饰，读屏不读。
 */
export function AuthFrame({ children, termsUrl }: { readonly children: ReactNode; readonly termsUrl?: string | undefined }) {
  const { t, language } = useI18n()
  // 页脚和“同意条款”那一句用同一个隐私政策地址（站点检查 P1：页脚只有条款没有隐私政策）。
  const privacyUrl = privacyUrlFor(termsUrl, PRIVACY_URL_CONFIGURED)
  return (
    <div className="auth-split">
      <div className="auth-pane">
        <div className="auth-head">
          <a href="/" className="brand auth-brand" aria-label={t("brand.home")}>
            <ConsoleLockup className="brand-lockup" />
          </a>
          <div className="auth-tools">
            <ThemeToggle />
            <LanguageMenu />
          </div>
        </div>
        <main className="auth-main">{children}</main>
        <footer className="auth-footer">
          <FooterDither />
          <h2>/ MIRABASE</h2>
          <ul>
            {termsUrl !== undefined && <li><a href={termsUrl} target="_blank" rel="noreferrer">{t("footer.terms")}</a></li>}
            {privacyUrl !== undefined && <li><a href={privacyUrl} target="_blank" rel="noreferrer">{t("footer.privacy")}</a></li>}
            <li><a href={blogUrl(language)} target="_blank" rel="noreferrer">{t("footer.blog")}</a></li>
            <li><a href={docsUrl(language, "/contact")} target="_blank" rel="noreferrer">
              <svg className="auth-footer-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18v14H3V5Zm0 1 9 7 9-7" /></svg>
              <span>{t("footer.contact")}</span>
            </a></li>
            <li><a href={docsUrl(language)} target="_blank" rel="noreferrer">{t("nav.docs")}</a></li>
            <li><a href="https://github.com/mirabase" target="_blank" rel="noreferrer">GitHub</a></li>
          </ul>
        </footer>
      </div>
      <div className="auth-art" aria-hidden="true" />
    </div>
  )
}

/**
 * 注册与登录页上的“同意服务条款和隐私政策”。没有条款地址（自部署没配 `VITE_MIRABASE_TERMS_URL`）时不显示，
 * 调用方此时也不该要求勾选。`attempted`：用户在没勾的时候点了继续，把提示亮出来。
 */
export function AgreeToTerms({ termsUrl, privacyUrl, checked, attempted, onChange }: {
  readonly termsUrl: string
  readonly privacyUrl: string | undefined
  readonly checked: boolean
  readonly attempted: boolean
  readonly onChange: (checked: boolean) => void
}) {
  const { t } = useI18n()
  const hintId = useId()
  const showHint = attempted && !checked
  return (
    <div className="agree">
      <label className="check">
        <input
          type="checkbox"
          checked={checked}
          aria-invalid={showHint ? true : undefined}
          aria-describedby={showHint ? hintId : undefined}
          onChange={(event) => { onChange(event.target.checked) }}
        />
        <span>
          {t("login.agree.before")}
          <a className="text-link" href={termsUrl} target="_blank" rel="noreferrer">{t("login.agree.terms")}</a>
          {privacyUrl !== undefined && (
            <>
              {t("login.agree.and")}
              <a className="text-link" href={privacyUrl} target="_blank" rel="noreferrer">{t("login.agree.privacy")}</a>
            </>
          )}
          {t("login.agree.after")}
        </span>
      </label>
      {showHint && <span id={hintId} className="field-error" role="alert">{t("login.agree.required")}</span>}
    </div>
  )
}

/** A section's icon before its slash label. Decoration: the label beside it already names the section. */
export function SectionIcon({ name }: { readonly name: SectionIconName }) {
  return (
    <svg className="section-icon" viewBox="0 0 7 7" width="14" height="14" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      <path fill="currentColor" d={sectionIconPath(name)} />
    </svg>
  )
}

/** The icon of a panel toggle. Decoration: the button carries the name. */
export function PanelIcon({ name }: { readonly name: PanelIconName }) {
  return (
    <svg className="panel-icon" viewBox="0 0 7 7" width="14" height="14" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      <path fill="currentColor" d={pixelIconPath(PANEL_ICONS[name])} />
    </svg>
  )
}

export function GitHubMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  )
}
