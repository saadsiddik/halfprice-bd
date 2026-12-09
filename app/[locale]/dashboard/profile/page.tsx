import { getLocale, getTranslations } from "next-intl/server";
import { AtSign, Camera, IdCard, MapPin, Phone, UserRound } from "lucide-react";
import { FacebookIcon } from "@/components/ui/brand-icons";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { getScoreBreakdown } from "@/lib/score";
import { getSetting } from "@/lib/settings";
import { PanelHeading } from "@/components/layout/panel-shell";
import { SectionCard } from "@/components/profile/section-card";
import {
  AvatarForm, BasicsForm, EmailVerifyForm, FacebookForm, IdDocForm, LocationForm, PhoneVerifyForm,
} from "@/components/profile/profile-forms";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { formatNumber } from "@/lib/utils";

export async function generateMetadata() {
  const t = await getTranslations("panel");
  return { title: t("profile") };
}

export default async function ProfilePage() {
  const session = await requireUser("/dashboard/profile");
  const locale = await getLocale();
  const t = await getTranslations("profile");
  const tp = await getTranslations("panel");
  const [user, { steps, score, fbMode }, pageUrl] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: session.id } }),
    getScoreBreakdown(session.id),
    getSetting("facebook_page_url"),
  ]);
  const step = (key: string) => steps.find((s) => s.key === key);
  const chip = (...keys: string[]) => {
    const ss = keys.map(step).filter(Boolean) as NonNullable<ReturnType<typeof step>>[];
    if (!ss.length) return { chip: undefined, done: false };
    const done = ss.every((s) => s.done);
    const pts = ss.reduce((a, s) => a + s.percent, 0);
    return { chip: done ? t("done") : `+${formatNumber(pts, locale)}%`, done };
  };

  return (
    <>
      <PanelHeading
        title={tp("profile")}
        subtitle={t("subtitle", { score: formatNumber(score, locale) })}
        action={<Link href={`/seller/${user.id}`} className={buttonVariants({ variant: "outline" })}>{t("viewPublic")}</Link>}
      />
      <div className="grid gap-5">
        <SectionCard id="photo" icon={<Camera />} color="#2F6BFF" title={t("photoTitle")} description={t("photoDesc")} {...chip("avatar")}>
          <AvatarForm avatarUrl={user.avatarUrl} name={user.name ?? ""} />
        </SectionCard>

        <SectionCard id="basics" icon={<UserRound />} color="#FF5A3C" title={t("basicsTitle")} description={t("basicsDesc")} {...chip("name", "bio")}>
          <BasicsForm name={user.name ?? ""} bio={user.bio ?? ""} />
        </SectionCard>

        <div className="grid gap-5 lg:grid-cols-2">
          <SectionCard id="phone" icon={<Phone />} color="#12A150" title={t("phoneTitle")} description={t("phoneDesc")} {...chip("phone_verified")}>
            <PhoneVerifyForm phone={user.phone ?? ""} verified={!!user.phoneVerifiedAt} />
          </SectionCard>
          <SectionCard id="email" icon={<AtSign />} color="#E0337E" title={t("emailTitle")} description={t("emailDesc")} {...chip("email_verified")}>
            <EmailVerifyForm email={user.email ?? ""} verified={!!user.emailVerifiedAt} />
          </SectionCard>
        </div>

        <SectionCard id="location" icon={<MapPin />} color="#F26A00" title={t("locationTitle")} description={t("locationDesc")} {...chip("location")}>
          <LocationForm division={user.division ?? ""} district={user.district ?? ""} area={user.area ?? ""} />
        </SectionCard>

        <div className="grid gap-5 lg:grid-cols-2">
          {fbMode !== "off" && (
            <SectionCard id="facebook" icon={<FacebookIcon />} color="#1877F2" title={t("facebookTitle")} description={fbMode === "follow_click" ? t("facebookFollowDesc") : t("facebookDesc")} {...chip("facebook")}>
              <FacebookForm mode={fbMode} facebookUrl={user.facebookUrl ?? ""} stepDone={user.facebookStepDone} pageUrl={pageUrl} />
            </SectionCard>
          )}
          <SectionCard id="id" icon={<IdCard />} color="#7C4DFF" title={t("idTitle")} description={t("idDesc")} {...chip("id_verified")}>
            <IdDocForm status={user.idVerifiedAt ? "verified" : user.idDocKey ? "pending" : "none"} />
          </SectionCard>
        </div>
      </div>
    </>
  );
}
