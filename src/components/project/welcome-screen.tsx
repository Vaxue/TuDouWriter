import { useEffect, useState } from "react"
import { BookOpenText, ChevronRight, FolderOpen, Plus, X, Database } from "lucide-react"
import { Button } from "@/components/ui/button"
import { getRecentProjects, removeFromRecentProjects } from "@/lib/project-store"
import type { WikiProject } from "@/types/wiki"
import { useTranslation } from "react-i18next"
import { useWikiStore } from "@/stores/wiki-store"
import { isIOSPlatform } from "@/lib/platform"
import { importBackup } from "@/lib/backup/import"
import logoImg from "@/assets/QM-LOGO.png"
import { formatUserFacingError } from "@/lib/user-facing-error"

interface WelcomeScreenProps {
  onCreateProject: () => void
  onOpenProject: () => void
  onSelectProject: (project: WikiProject) => void
}

export function WelcomeScreen({
  onCreateProject,
  onOpenProject,
  onSelectProject,
}: WelcomeScreenProps) {
  const { t } = useTranslation()
  const novelMode = useWikiStore((s) => s.novelMode)
  const [recentProjects, setRecentProjects] = useState<WikiProject[]>([])
  const [isRestoring, setIsRestoring] = useState(false)

  useEffect(() => {
    getRecentProjects().then(setRecentProjects).catch(() => {})
  }, [])

  async function handleRemoveRecent(e: React.MouseEvent, path: string) {
    e.stopPropagation()
    await removeFromRecentProjects(path)
    const updated = await getRecentProjects()
    setRecentProjects(updated)
  }

  async function handleRestoreBackup() {
    if (isRestoring) return
    setIsRestoring(true)
    try {
      const result = await importBackup("full", undefined, (progress) => {
        console.log("[数据恢复]", progress.stage, progress.message)
      })
      if (result.success) {
        // 恢复成功后刷新最近项目列表
        const updated = await getRecentProjects()
        setRecentProjects(updated)
        alert(`恢复成功！共恢复 ${result.projects.filter(p => p.success).length} 个项目。\n请在列表中选择项目打开。`)
      } else {
        alert(formatUserFacingError(result.error || "未知错误", "backup"))
      }
    } catch (e) {
      alert(formatUserFacingError(e, "backup"))
    } finally {
      setIsRestoring(false)
    }
  }

  return (
    <div className="ios-welcome mobile-safe-top mobile-safe-bottom fixed inset-0 overflow-y-auto bg-background text-foreground">
      <div className="mx-auto flex min-h-full w-full max-w-xl flex-col px-5 pb-10 pt-6">
        <div className="flex items-center gap-3 pb-7">
          <div className="shrink-0 overflow-hidden rounded-[13px] shadow-sm">
            <img
              src={logoImg}
              alt={t(novelMode ? "novel.app.title" : "app.title")}
              className="h-14 w-14"
            />
          </div>
          <div className="min-w-0 text-left">
            <h1 className="truncate text-[28px] font-bold leading-tight">
              {t(novelMode ? "novel.app.title" : "app.title")}
            </h1>
            <p className="mt-0.5 truncate text-sm text-muted-foreground">
              专注写作，随时记录
            </p>
          </div>
        </div>

        <div className="grid w-full grid-cols-2 gap-3">
          <Button className="col-span-2 h-12 w-full text-[16px]" onClick={onCreateProject}>
            <Plus className="mr-1 h-5 w-5" />
            新建小说
          </Button>
          <Button className="h-12 w-full bg-card text-[15px]" variant="secondary" onClick={onOpenProject}>
            <FolderOpen className="mr-2 h-4 w-4" />
            导入小说
          </Button>
          <Button className="h-12 w-full bg-card text-[15px]" variant="secondary" onClick={handleRestoreBackup} disabled={isRestoring}>
            <Database className="mr-2 h-4 w-4" />
            {isRestoring ? "恢复中..." : "恢复数据"}
          </Button>
        </div>

        {(
          <div className="mt-8 w-full">
            <div className="mb-2 px-1 text-[13px] font-medium uppercase text-muted-foreground">
              我的小说
            </div>
            <div className="overflow-hidden rounded-xl bg-card">
              {recentProjects.length === 0 ? (
                <div className="flex min-h-28 flex-col items-center justify-center px-6 text-center">
                  <BookOpenText className="mb-2 h-6 w-6 text-muted-foreground/45" />
                  <div className="text-sm font-medium">还没有小说</div>
                  <div className="mt-1 text-xs text-muted-foreground">新建小说后会显示在这里</div>
                </div>
              ) : null}
              {recentProjects.map((proj) => (
                <div
                  key={proj.path}
                  className="group flex min-h-[68px] w-full items-center border-b border-border/70 px-4 text-left last:border-0 active:bg-accent"
                >
                  <div className="mr-3 flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-primary/10 text-primary">
                    <BookOpenText className="h-5 w-5" />
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectProject(proj)}
                    className="min-w-0 flex-1 text-left"
                    aria-label={`${t("welcome.openProject")}: ${proj.name}`}
                  >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[16px] font-medium">{proj.name}</div>
                    <div className="mt-0.5 truncate text-[12px] text-muted-foreground">
                      {isIOSPlatform() ? "存储于此 iPhone" : proj.path}
                    </div>
                  </div>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => void handleRemoveRecent(e, proj.path)}
                    className="ml-1 flex h-11 w-9 shrink-0 items-center justify-center text-muted-foreground active:text-destructive md:h-8 md:w-8 md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100"
                    aria-label={`${t("common.delete", { defaultValue: "删除" })}: ${proj.name}`}
                    title={t("common.delete", { defaultValue: "删除" })}
                  >
                    <X className="h-3.5 w-3.5 text-muted-foreground" />
                  </button>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/40" />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
