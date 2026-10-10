import { useCallback, useEffect, useState } from "react";
import { useApp } from "../app/providers";
import { allPages, mutate } from "../shared/lib/api";
import {
  Avatar,
  Badge,
  Button,
  Card,
  ErrorText,
  Field,
  Notice,
  PageTitle,
} from "../shared/ui";
type Invitation = {
  id: string;
  email: string;
  status: "pending" | "accepted" | "revoked" | "expired";
  expiresAt: string;
};
const roles = {
  owner: "Chủ nhóm",
  admin: "Quản trị viên",
  member: "Thành viên",
  viewer: "Người xem",
};
const statuses = {
  pending: "Đang chờ",
  accepted: "Đã tham gia",
  revoked: "Đã thu hồi",
  expired: "Hết hạn",
};
export function MembersPage() {
  const {
    group,
    state,
    addMember,
    changeRole,
    lifecycle,
    updateGroup,
    setNotice,
  } = useApp();
  const actor = group.members.find((m) => m.id === state.actorId);
  const canManage = actor?.role === "owner" || actor?.role === "admin";
  const [groupName, setGroupName] = useState(group.name);
  const [description, setDescription] = useState(group.description ?? "");
  const [renameId, setRenameId] = useState("");
  const [renameValue, setRenameValue] = useState("");
  const [reason, setReason] = useState("");
  const [ack, setAck] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [memberId, setMemberId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [inviteError, setInviteError] = useState("");
  const [link, setLink] = useState("");
  const [invites, setInvites] = useState<Invitation[]>([]);
  const load = useCallback(async () => {
    if (!canManage) return;
    try {
      setInvites(await allPages<Invitation>(`/groups/${group.id}/invitations`));
      setInviteError("");
    } catch (e) {
      setInviteError((e as Error).message);
    }
  }, [group.id, canManage]);
  useEffect(() => {
    void load();
  }, [load]);
  async function act(work: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageTitle
        title="Thành viên & quyền"
        subtitle={`Quản lý ${group.members.length} người trong ${group.name}.`}
      />
      <ErrorText message={error} />
      {canManage && (
        <Card title="Trạng thái nhóm và thành viên">
          <p>
            {group.archived
              ? "Nhóm đã lưu trữ — chỉ đọc"
              : "Nhóm đang hoạt động"}
          </p>
          <Field label="Lý do thay đổi quản lý">
            <input value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          {!group.archived && (
            <label>
              <input
                type="checkbox"
                checked={ack}
                onChange={(e) => setAck(e.target.checked)}
              />
              Tôi chấp nhận lưu trữ kể cả khi nhóm chưa cân bằng.
            </label>
          )}
          <Button
            disabled={busy || !reason.trim()}
            onClick={() =>
              void act(() =>
                lifecycle(
                  group.archived ? "reopen" : "archive",
                  reason,
                  undefined,
                  undefined,
                  ack,
                ),
              )
            }
          >
            {group.archived ? "Mở lại nhóm" : "Lưu trữ nhóm"}
          </Button>
        </Card>
      )}
      {canManage && !group.archived && (
        <Card title="Thông tin nhóm">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void act(() => updateGroup(groupName, description));
            }}
          >
            <Field label="Tên nhóm">
              <input
                required
                maxLength={120}
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
              />
            </Field>
            <Field label="Mô tả nhóm">
              <textarea
                maxLength={1000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Field>
            <Button type="submit" disabled={busy}>
              Lưu thông tin nhóm
            </Button>
          </form>
          <Field label="Đổi tên thành viên">
            <select
              value={renameId}
              onChange={(e) => setRenameId(e.target.value)}
            >
              <option value="">Chọn thành viên</option>
              {group.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            <input
              aria-label="Tên mới của thành viên"
              maxLength={100}
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
            />
          </Field>
          <Button
            disabled={
              busy || !renameId || !renameValue.trim() || !reason.trim()
            }
            onClick={() =>
              void act(() => lifecycle("rename", reason, renameId, renameValue))
            }
          >
            Lưu tên mới
          </Button>
        </Card>
      )}
      <div className="columns wide">
        <Card
          title="Thành viên"
          subtitle="Thành viên nhận lời mời để liên kết tài khoản và xác nhận hoàn trả."
        >
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Thành viên</th>
                  <th>Email</th>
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
                    <td>{m.email || "Chưa liên kết"}</td>
                    <td>
                      {m.role === "owner" ? (
                        roles.owner
                      ) : (
                        <select
                          aria-label={`Vai trò ${m.name}`}
                          value={m.role}
                          disabled={
                            busy ||
                            group.archived ||
                            actor?.role !== "owner" ||
                            !m.userId
                          }
                          onChange={(e) => {
                            const role = e.target.value as
                              "admin" | "member" | "viewer";
                            void act(async () => {
                              await changeRole(m.id, role);
                              setNotice("Đã cập nhật vai trò.");
                            });
                          }}
                        >
                          <option value="viewer">Người xem</option>
                          <option value="member">Thành viên</option>
                          <option value="admin">Quản trị viên</option>
                        </select>
                      )}
                    </td>
                    <td>
                      <Badge tone={m.userId ? "green" : "amber"}>
                        {m.inactive
                          ? "Ngừng hoạt động"
                          : m.id === state.actorId
                            ? "Bạn"
                            : m.userId
                              ? "Đã tham gia"
                              : "Tên tạm"}
                      </Badge>
                      {canManage && !group.archived && m.role !== "owner" && (
                        <Button
                          disabled={busy || !reason.trim()}
                          onClick={() =>
                            void act(() =>
                              lifecycle(
                                m.inactive ? "reactivate" : "deactivate",
                                reason,
                                m.id,
                              ),
                            )
                          }
                        >
                          {m.inactive ? "Kích hoạt lại" : "Ngừng hoạt động"}
                        </Button>
                      )}
                      {actor?.role === "owner" &&
                        !group.archived &&
                        m.role !== "owner" &&
                        m.userId &&
                        !m.inactive && (
                          <Button
                            disabled={busy || !reason.trim()}
                            onClick={() =>
                              void act(() =>
                                lifecycle("transfer", reason, m.id),
                              )
                            }
                          >
                            Chuyển quyền chủ nhóm
                          </Button>
                        )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Notice title="Bảo toàn lịch sử">
            Thành viên chưa liên kết vẫn được chia tiền. Khi mời, chọn đúng tên
            tạm để giữ các khoản đã ghi.
          </Notice>
          {canManage && !group.archived && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void act(async () => {
                  await addMember(name.trim());
                  setName("");
                  setNotice("Đã thêm thành viên.");
                });
              }}
            >
              <Field label="Tên thành viên mới">
                <input
                  required
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
              <Button type="submit" disabled={busy || !name.trim()}>
                Thêm thành viên
              </Button>
            </form>
          )}
        </Card>
        <div className="stack">
          {canManage && !group.archived ? (
            <>
              <Card
                title="Mời vào nhóm"
                subtitle="Liên kết chỉ được nhận bởi tài khoản đúng email."
              >
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void act(async () => {
                      const result = await mutate<{ token: string }>(
                        `/groups/${group.id}/invitations`,
                        {
                          email: email.trim().toLowerCase(),
                          ...(memberId ? { memberId } : {}),
                        },
                      );
                      setLink(
                        `${window.location.origin}/join#token=${encodeURIComponent(result.token)}`,
                      );
                      setNotice(
                        "Đã tạo lời mời. Sao chép liên kết để gửi cho người nhận.",
                      );
                      await load();
                    });
                  }}
                >
                  <Field label="Email người nhận">
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </Field>
                  <Field label="Liên kết với thành viên">
                    <select
                      value={memberId}
                      onChange={(e) => setMemberId(e.target.value)}
                    >
                      <option value="">Thêm người mới khi nhận lời mời</option>
                      {group.members
                        .filter((m) => !m.userId && !m.inactive)
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                    </select>
                  </Field>
                  <Button type="submit" disabled={busy}>
                    Tạo liên kết mời
                  </Button>
                </form>
                {link && (
                  <div style={{ marginTop: 16 }}>
                    <Field label="Liên kết vừa tạo">
                      <input
                        readOnly
                        value={link}
                        onFocus={(e) => e.target.select()}
                      />
                    </Field>
                    <Button
                      onClick={() =>
                        void navigator.clipboard
                          .writeText(link)
                          .then(() => setNotice("Đã sao chép liên kết."))
                          .catch(() =>
                            setError("Hãy chọn và sao chép liên kết ở trên."),
                          )
                      }
                    >
                      Sao chép liên kết
                    </Button>
                    <p className="muted">
                      Liên kết có hiệu lực 7 ngày. Tạo lại cho cùng người nhận
                      sẽ thu hồi lời mời cũ.
                    </p>
                  </div>
                )}
              </Card>
              <Card title="Lời mời đã tạo">
                <ErrorText message={inviteError} />
                <Button variant="ghost" onClick={() => void load()}>
                  Tải lại lời mời
                </Button>
                {invites.map((i) => (
                  <div className="soft-row" key={i.id}>
                    <p>{i.email}</p>
                    <Badge tone={i.status === "pending" ? "amber" : "neutral"}>
                      {statuses[i.status]}
                    </Badge>
                    <small>
                      {" "}
                      · Hết hạn{" "}
                      {new Date(i.expiresAt).toLocaleDateString("vi-VN")}
                    </small>
                    {(i.status === "pending" || i.status === "expired") && (
                      <Button
                        variant="ghost"
                        disabled={busy}
                        onClick={() =>
                          void act(async () => {
                            await mutate(
                              `/groups/${group.id}/invitations/${i.id}/revoke`,
                              {},
                            );
                            setLink("");
                            await load();
                          })
                        }
                      >
                        Thu hồi
                      </Button>
                    )}
                  </div>
                ))}
                {!invites.length && !inviteError && <p>Chưa có lời mời.</p>}
              </Card>
            </>
          ) : (
            <Notice title="Quản lý lời mời">
              Chủ nhóm hoặc quản trị viên có thể mời thêm thành viên.
            </Notice>
          )}
        </div>
      </div>
    </>
  );
}
