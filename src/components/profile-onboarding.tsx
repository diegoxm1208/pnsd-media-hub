"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { ProfileEditor } from "@/components/profile-editor";

type Choice = { id: string; name: string };
type Profile = {
  id: string;
  first_name: string;
  last_name: string;
  avatar_url: string | null;
  user_id?: string | null;
  username?: string | null;
  specialties?: string[] | null;
};

export function ProfileOnboarding({
  profile,
  birthDate,
  pastoralIds,
  chapelId,
  pastorals,
  chapels,
  roleName
}: {
  profile: Profile;
  birthDate: string;
  pastoralIds: string[];
  chapelId: string;
  pastorals: Choice[];
  chapels: Choice[];
  roleName: string;
}) {
  const [open, setOpen] = useState(true);
  if (!open) return null;

  return (
    <div className="profile-onboarding-overlay" role="presentation">
      <section
        className="profile-onboarding-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-onboarding-title"
      >
        <button
          type="button"
          className="profile-onboarding-close"
          aria-label="Completar perfil más tarde"
          title="Completar más tarde"
          onClick={() => setOpen(false)}
        >
          <X size={18} />
        </button>
        <div className="profile-onboarding-intro">
          <span>BIENVENIDO A PNSD MEDIA HUB</span>
          <h2 id="profile-onboarding-title">Completa tu perfil</h2>
          <p>Antes de comenzar, cuéntanos un poco más sobre ti. Puedes terminarlo ahora o continuar más tarde desde Mi perfil.</p>
        </div>
        <ProfileEditor
          profile={profile}
          birthDate={birthDate}
          pastoralIds={pastoralIds}
          chapelId={chapelId}
          pastorals={pastorals}
          chapels={chapels}
          roleName={roleName}
        />
      </section>
    </div>
  );
}
