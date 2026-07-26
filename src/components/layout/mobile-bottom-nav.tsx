import { useState } from "react"
import {
  BookOpenText,
  Brain,
  FileText,
  FolderOpen,
  Menu,
  MessageSquareText,
  Network,
  Search,
  Settings,
  Sparkles,
  ChevronRight,
  X,
} from "lucide-react"
import { useTranslation } from "react-i18next"
import { useWikiStore, type WikiState } from "@/stores/wiki-store"

type NavView = WikiState["activeView"]

interface MobileBottomNavProps {
  onOpenLibrary: () => void
  onSwitchProject: () => void
}

const MORE_ITEMS: Array<{
  view: NavView
  icon: typeof Search
  labelKey: string
}> = [
  { view: "search", icon: Search, labelKey: "novel.nav.search" },
  { view: "lint", icon: Brain, labelKey: "novel.nav.lint" },
  { view: "soul", icon: Sparkles, labelKey: "novel.nav.soul" },
  { view: "graph", icon: Network, labelKey: "novel.nav.graph" },
  { view: "bookAnalysis", icon: BookOpenText, labelKey: "novel.nav.dismantling" },
  { view: "settings", icon: Settings, labelKey: "novel.nav.settings" },
]

export function MobileBottomNav({ onOpenLibrary, onSwitchProject }: MobileBottomNavProps) {
  const { t } = useTranslation()
  const activeView = useWikiStore((state) => state.activeView)
  const setActiveView = useWikiStore((state) => state.setActiveView)
  const chatExpanded = useWikiStore((state) => state.chatExpanded)
  const setChatExpanded = useWikiStore((state) => state.setChatExpanded)
  const [moreOpen, setMoreOpen] = useState(false)

  const selectView = (view: NavView) => {
    setChatExpanded(false)
    setActiveView(view)
    setMoreOpen(false)
  }

  const openChapters = () => {
    setChatExpanded(false)
    if (activeView === "wiki") onOpenLibrary()
    else setActiveView("wiki")
  }

  const openChat = () => {
    setActiveView("wiki")
    setChatExpanded(true)
  }

  const primaryItems = [
    {
      id: "chapters",
      label: t("nav.wiki"),
      icon: FileText,
      active: activeView === "wiki" && !chatExpanded,
      onClick: openChapters,
    },
    {
      id: "outlines",
      label: "大纲",
      icon: FolderOpen,
      active: activeView === "sources",
      onClick: () => selectView("sources"),
    },
    {
      id: "chat",
      label: t("mobileNav.aiWriting"),
      icon: MessageSquareText,
      active: activeView === "wiki" && chatExpanded,
      onClick: openChat,
    },
    {
      id: "review",
      label: t("nav.reviewCenter"),
      icon: BookOpenText,
      active: activeView === "reviewCenter",
      onClick: () => selectView("reviewCenter"),
    },
    {
      id: "more",
      label: t("mobileNav.more"),
      icon: Menu,
      active: moreOpen || MORE_ITEMS.some((item) => item.view === activeView),
      onClick: () => setMoreOpen(true),
    },
  ]

  return (
    <>
      {moreOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/25 backdrop-blur-[2px]" onClick={() => setMoreOpen(false)}>
          <section
            className="ios-more-sheet mobile-safe-bottom w-full rounded-t-[20px] bg-background px-4 pb-3 pt-2 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
            aria-label={t("mobileNav.more")}
          >
            <div className="mx-auto mb-2 h-1.5 w-9 rounded-full bg-muted-foreground/25" />
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-[22px] font-bold">{t("mobileNav.more")}</h2>
              <button
                type="button"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground active:opacity-60"
                onClick={() => setMoreOpen(false)}
                aria-label={t("common.close")}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="overflow-hidden rounded-xl bg-card">
              {MORE_ITEMS.map((item) => {
                const Icon = item.icon
                return (
                  <button
                    key={item.view}
                    type="button"
                    className={`flex min-h-12 w-full items-center gap-3 border-b border-border/70 px-4 text-[16px] last:border-0 ${
                      activeView === item.view ? "text-primary" : "text-foreground active:bg-accent"
                    }`}
                    onClick={() => selectView(item.view)}
                  >
                    <Icon className="h-5 w-5 text-primary" />
                    <span className="min-w-0 flex-1 truncate text-left">{t(item.labelKey)}</span>
                    <ChevronRight className="h-4 w-4 text-muted-foreground/50" />
                  </button>
                )
              })}
            </div>
            <button
              type="button"
              className="mt-3 flex h-12 w-full items-center justify-center rounded-xl bg-card text-[16px] font-medium text-primary active:opacity-60"
              onClick={() => {
                setMoreOpen(false)
                onSwitchProject()
              }}
            >
              {t("nav.switchProject")}
            </button>
          </section>
        </div>
      )}

      <nav className="ios-tab-bar mobile-safe-bottom grid h-[calc(3.75rem+env(safe-area-inset-bottom))] shrink-0 grid-cols-5 border-t bg-background/90 px-1 backdrop-blur-xl">
        {primaryItems.map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`flex min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-medium ${
                item.active ? "text-primary" : "text-muted-foreground"
              }`}
              aria-current={item.active ? "page" : undefined}
            >
              <Icon className="h-[22px] w-[22px]" strokeWidth={item.active ? 2.4 : 1.9} />
              <span className="max-w-full truncate">{item.label}</span>
            </button>
          )
        })}
      </nav>
    </>
  )
}
