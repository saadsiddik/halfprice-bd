import { Card } from "@/components/ui/card";
import { TierSticker } from "@/components/ui/tier-sticker";

export function AuthCard({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col px-4 py-10 sm:py-16">
      <Card className="relative p-7 sm:p-9 animate-drop-in">
        <TierSticker color="#FF2E93" className="absolute -top-4 right-6" size="sm">-50%+</TierSticker>
        <h1 className="font-display text-2xl font-extrabold tracking-tight">{title}</h1>
        <p className="mt-1 mb-6 text-sm text-muted">{subtitle}</p>
        {children}
      </Card>
    </div>
  );
}
