import * as React from "react";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

interface AccountCardShellProps {
  header: React.ReactNode;
  actions?: React.ReactNode;
  expanded?: boolean;
  expandedContent?: React.ReactNode;
  className?: string;
  headerClassName?: string;
  handleProps?: React.HTMLAttributes<HTMLDivElement>;
  bodyClassName?: string;
  headerProps?: React.HTMLAttributes<HTMLDivElement>;
}

export function AccountCardShell({
  header,
  actions,
  expanded,
  expandedContent,
  className,
  headerClassName,
  handleProps,
  bodyClassName,
  headerProps,
}: AccountCardShellProps) {
  const { className: extraHeaderClassName, ...restHeaderProps } = headerProps || {};
  const { className: handleClassName, ...restHandleProps } = handleProps || {};

  return (
    <Card
      className={cn(
        "w-full overflow-hidden transition-all shadow-sm hover:shadow-md",
        className
      )}
    >
      <div
        className={cn("flex items-center p-3", headerClassName, extraHeaderClassName)}
        {...restHeaderProps}
      >
        <div
          className={cn("flex flex-1 items-center gap-3 overflow-hidden", handleClassName)}
          {...restHandleProps}
        >
          {header}
        </div>
        {actions ? <div className="flex items-center gap-1 ml-2">{actions}</div> : null}
      </div>

      {expanded ? (
        <div>
          <Separator />
          <div className={cn("p-3 bg-muted/30 overflow-hidden", bodyClassName)}>
            {expandedContent}
          </div>
        </div>
      ) : null}
    </Card>
  );
}
