import type { Group, User } from "../database/types.js";
import { ensure } from "./errors.js";
export function memberOf(group: Group, user: User) {
  const member = group.members.find(
    (m) => m.userId === user._id && !m.inactive,
  );
  ensure(member, 404, "GROUP_NOT_FOUND", "Không tìm thấy nhóm.");
  return member;
}
export function managerOf(group: Group, user: User) {
  const member = memberOf(group, user);
  ensure(
    member.role === "owner" || member.role === "admin",
    403,
    "FORBIDDEN",
    "Cần quyền quản lý nhóm.",
  );
  return member;
}
