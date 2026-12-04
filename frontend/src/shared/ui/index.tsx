import {
  createContext,
  useContext,
  type ReactNode,
  type ButtonHTMLAttributes,
} from "react";
import manifest from "./figma-assets.json";
import { SelectLabelContext } from "./Select";
export { Select } from "./Select";
import type { Member } from "../../features/groups/types";
export const ScreenContext = createContext("15:16697");
export function Icon({ name }: { name: string }) {
  const screen = useContext(ScreenContext);
  const maps = manifest as Record<string, Record<string, string>>;
  const src =
    maps[screen]?.[name] ?? Object.values(maps).find((m) => m[name])?.[name];
  return src ? (
    <img className="icon" src={src} alt="" aria-hidden="true" />
  ) : null;
}
export function Button({
  children,
  icon,
  variant = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  icon?: string;
  variant?: string;
}) {
  return (
    <button type="button" className={`button ${variant}`} {...props}>
      {icon && <Icon name={icon} />} {children}
    </button>
  );
}
export function Badge({
  children,
  tone = "green",
  icon,
}: {
  children: ReactNode;
  tone?: string;
  icon?: string;
}) {
  return (
    <span className={`badge ${tone}`}>
      {icon && <Icon name={icon} />} {children}
    </span>
  );
}
export function Notice({
  title,
  children,
  tone = "cyan",
  icon = "Info",
}: {
  title: string;
  children?: ReactNode;
  tone?: string;
  icon?: string;
}) {
  return (
    <div className={`notice ${tone}`}>
      <Icon name={icon} />
      <div>
        <strong>{title}</strong>
        {children && <p>{children}</p>}
      </div>
    </div>
  );
}
export function Card({
  title,
  subtitle,
  children,
  action,
  className = "",
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section className={`card ${className}`}>
      {title && (
        <div className="card-heading">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
export function PageTitle({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children?: ReactNode;
}) {
  return (
    <header className="page-title">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      <div className="actions">{children}</div>
    </header>
  );
}
export function Avatar({
  member,
  size = "",
}: {
  member: Pick<Member, "id" | "name">;
  size?: string;
}) {
  return (
    <span
      className={`avatar ${["minh", "huy"].includes(member.id) ? "cyan" : "sage"} ${size}`}
    >
      {member.name.slice(0, 1)}
    </span>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}
export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <SelectLabelContext.Provider value={label}>
        {children}
      </SelectLabelContext.Provider>
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function ErrorText({ message }: { message: string }) {
  return message ? (
    <p className="error-text" role="alert">
      {message}
    </p>
  ) : null;
}
