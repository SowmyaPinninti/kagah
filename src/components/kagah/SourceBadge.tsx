import type { DataSource } from "@/services/types";
import { Badge } from "@/components/ui/badge";

export function SourceBadge({ source }: { source: DataSource }) {
  return source === "live"
    ? <Badge className="bg-primary text-primary-foreground">Live</Badge>
    : source === "reference"
      ? <Badge variant="outline">Reference data</Badge>
      : <Badge variant="outline" className="border-accent text-accent">Sample data</Badge>;
}
