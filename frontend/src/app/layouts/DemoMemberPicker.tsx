import { useEffect, useRef } from "react";
import { useDemo } from "../providers";
import { Avatar } from "../../shared/ui";

const roles = {
  owner: "Chủ nhóm",
  admin: "Quản trị viên",
  member: "Thành viên",
};

export function DemoMemberPicker() {
  const { group, state, update } = useDemo();
  const root = useRef<HTMLDetailsElement>(null);
  const actor =
    group.members.find((m) => m.id === state.actorId) ?? group.members[0];
  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (root.current && !root.current.contains(event.target as Node))
        root.current.open = false;
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  return (
    <div className="demo-role-control">
      <span id="demo-role-label">Đang xem với vai trò</span>
      <details
        ref={root}
        className="demo-member-picker"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            root.current!.open = false;
            root.current?.querySelector("summary")?.focus();
          }
        }}
      >
        <summary aria-describedby="demo-role-label">
          <Avatar member={actor} size="small" />
          <span>{actor.name}</span>
          <span className="picker-chevron" aria-hidden="true" />
        </summary>
        <div className="demo-member-menu">
          <p>CHỌN THÀNH VIÊN DEMO</p>
          {group.members.map((member) => (
            <button
              key={member.id}
              type="button"
              aria-pressed={member.id === actor.id}
              onClick={() => {
                update((s) => ({ ...s, actorId: member.id }));
                root.current!.open = false;
                root.current?.querySelector("summary")?.focus();
              }}
            >
              <Avatar member={member} size="small" />
              <span className="picker-person">
                <strong>{member.name}</strong>
                <small>{roles[member.role]}</small>
              </span>
              {member.id === actor.id && (
                <span className="picker-check" aria-hidden="true">
                  ✓
                </span>
              )}
            </button>
          ))}
        </div>
      </details>
    </div>
  );
}
