import { useState } from "react";

import { useDemo } from "../app/providers";
import {
  Avatar,
  Badge,
  Button,
  Card,
  ErrorText,
  Field,
  Icon,
  Notice,
  PageTitle,
} from "../shared/ui";

const roleName = {
  owner: "Chủ nhóm",
  admin: "Quản trị viên",
  member: "Thành viên",
};
export function MembersPage() {
  const { group, state, updateGroup, setNotice } = useDemo();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const actor = group.members.find((m) => m.id === state.actorId);
  const canManage = actor?.role === "owner" || actor?.role === "admin";
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (!canManage) throw new Error("Cần quyền quản lý nhóm.");
      if (!name.trim()) throw new Error("Nhập tên thành viên.");
      updateGroup((g) => ({
        ...g,
        version: g.version + 1,
        members: [
          ...g.members,
          {
            id: crypto.randomUUID(),
            name: name.trim(),
            email: email.trim(),
            role: "member",
          },
        ],
        activity: [`Thêm thành viên ${name.trim()}`, ...g.activity],
      }));
      setAdding(false);
      setName("");
      setEmail("");
      setNotice("Đã thêm thành viên.");
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <>
      <PageTitle
        title="Thành viên & quyền"
        subtitle={`Quản lý ${group.members.length} người trong ${group.name}.`}
      >
        <Button
          icon="UserPlus"
          disabled={!canManage}
          onClick={() => setAdding(true)}
        >
          Thêm thành viên
        </Button>
      </PageTitle>
      <div className="columns wide">
        <Card
          title="Thành viên"
          subtitle="Vai trò quyết định quyền quản lý nhóm."
        >
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Thành viên</th>
                  <th>Liên hệ</th>
                  <th>Vai trò</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {group.members.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <div className="member-line">
                        <Avatar member={m} />
                        {m.name}
                      </div>
                    </td>
                    <td className="muted">
                      {m.email || "Chưa liên kết email"}
                    </td>
                    <td>
                      {m.role === "owner" ? (
                        roleName.owner
                      ) : (
                        <select
                          aria-label={`Vai trò ${m.name}`}
                          disabled={actor?.role !== "owner"}
                          value={m.role}
                          onChange={(e) => {
                            const role = e.target.value as "admin" | "member";
                            try {
                              updateGroup((g) => ({
                                ...g,
                                members: g.members.map((row) =>
                                  row.id === m.id ? { ...row, role } : row,
                                ),
                                activity: [
                                  `Đổi vai trò ${m.name}: ${roleName[role]}`,
                                  ...g.activity,
                                ],
                              }));
                              setNotice("Đã cập nhật vai trò trong bản demo.");
                            } catch (e) {
                              setError((e as Error).message);
                            }
                          }}
                        >
                          <option value="admin">Quản trị viên</option>
                          <option value="member">Thành viên</option>
                        </select>
                      )}
                    </td>
                    <td>
                      <Badge
                        tone={m.email ? "green" : "amber"}
                        icon={m.email ? "CircleCheck" : "UserRoundSearch"}
                      >
                        {m.id === state.actorId
                          ? "Bạn"
                          : m.email
                            ? "Đã tham gia"
                            : "Tên tạm"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Notice
            title="Giữ lịch sử thành viên"
            tone="amber"
            icon="TriangleAlert"
          >
            Thành viên cần có số dư 0 ₫ trước khi rời nhóm. Bản demo giữ thành
            viên để bảo toàn sổ.
          </Notice>
          <ErrorText message={error} />
        </Card>
        <div className="stack">
          <Card
            title="Liên kết mời"
            subtitle="Mời mọi người cùng quản lý chi phí."
          >
            <Notice title="Chưa kết nối dịch vụ lời mời" tone="sand">
              Liên kết tham gia nhóm sẽ hoạt động khi có backend. Hiện bạn có
              thể thêm thành viên bằng tên.
            </Notice>
          </Card>
          <Card title="Quyền theo vai trò">
            {[
              ["owner", "Crown", "Quản lý nhóm và vai trò"],
              ["admin", "Shield", "Quản lý thành viên"],
              ["member", "User", "Tạo chi phí, khai báo hoàn trả"],
            ].map(([role, icon, description]) => (
              <div className="row" style={{ marginBottom: 16 }} key={role}>
                <Icon name={icon} />
                <div>
                  <p style={{ fontSize: 12 }}>
                    {roleName[role as keyof typeof roleName]}
                  </p>
                  <small>{description}</small>
                </div>
              </div>
            ))}
          </Card>
        </div>
      </div>
      {adding && (
        <div className="modal-backdrop">
          <Card title="Thêm thành viên">
            <form onSubmit={add}>
              <Field label="Họ tên">
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoFocus
                />
              </Field>
              <Field label="Email (không bắt buộc)">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
              <ErrorText message={error} />
              <div className="form-footer">
                <Button variant="secondary" onClick={() => setAdding(false)}>
                  Hủy
                </Button>
                <Button type="submit">Thêm thành viên</Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </>
  );
}
