import { signIn } from "@/auth";
import { Button } from "@/components/ui/button";

export function GoogleButton({ label, orLabel, callbackUrl }: { label: string; orLabel: string; callbackUrl: string }) {
  return (
    <>
      <form
        action={async () => {
          "use server";
          await signIn("google", { redirectTo: callbackUrl });
        }}
      >
        <Button variant="outline" className="w-full" size="lg">{label}</Button>
      </form>
      <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-wider text-muted">
        <span className="h-px flex-1 bg-border" /> {orLabel} <span className="h-px flex-1 bg-border" />
      </div>
    </>
  );
}
