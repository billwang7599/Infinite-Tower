import type { ReactNode } from "react";
import { TEXT } from "../../components/styles.js";
import { SETTING_LABEL, SETTING_ROW } from "./styles.js";

/** One setting: its name and what it does on the left, its control (`children`) on the right. */
export function SettingRow({ htmlFor, label, hint, children }: {
  htmlFor: string; label: string; hint: string; children: ReactNode;
}) {
  return (
    <div className={SETTING_ROW}>
      <label htmlFor={htmlFor} className="flex min-w-0 flex-col gap-0.5">
        <span className={SETTING_LABEL}>{label}</span>
        <span className={TEXT.hint}>{hint}</span>
      </label>
      {children}
    </div>
  );
}

/** A section's heading inside a tab. */
export function SettingGroup({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="mt-5 first:mt-1">
      <h3 className="text-[11px] font-semibold tracking-[0.26em] text-verdigris uppercase">{title}</h3>
      <div className="mt-1">{children}</div>
    </section>
  );
}
