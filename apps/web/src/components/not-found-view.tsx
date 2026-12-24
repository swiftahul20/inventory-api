import { Link } from "@tanstack/react-router"
import { HugeiconsIcon } from "@hugeicons/react"
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons"
import { Button } from "@workspace/ui/components/button"

export function NotFoundView() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="bg-card w-full max-w-md rounded-3xl p-8 text-center shadow-[0_4px_24px_rgba(0,0,0,0.025)] dark:border dark:border-border dark:shadow-[0_4px_24px_rgba(0,0,0,0.16)]">
        <span className="bg-muted text-muted-foreground inline-flex rounded-full px-3 py-1 text-xs font-semibold tracking-wider uppercase">
          404
        </span>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">
          Page not found
        </h1>
        <p className="text-muted-foreground mt-2 text-sm">
          The page you are looking for does not exist or you do not have access
          to view it.
        </p>
        <div className="mt-6 flex justify-center">
          <Link to="/">
            <Button>
              <HugeiconsIcon icon={ArrowLeft01Icon} className="size-4" />
              <span>Back to Dashboard</span>
            </Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
