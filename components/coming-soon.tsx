import { Construction } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

/** Placeholder shown for features that are parked for now. */
export function ComingSoon({ description }: { description?: string }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Construction className="h-6 w-6" />
        </div>
        <div>
          <p className="font-medium">Not in use yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            {description ??
              "This feature is parked for now and will be enabled later."}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
