import type { ReactNode } from "react";
import { DocsShell } from "../../components/docs/DocsShell";
import { getNav } from "../../lib/docs";

export default function DocsLayout({ children }: { children: ReactNode }) {
  return <DocsShell nav={getNav()}>{children}</DocsShell>;
}
