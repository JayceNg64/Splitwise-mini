import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useApp } from "../app/providers";
import {
  Avatar,
  Badge,
  Button,
  Card,
  ErrorText,
  Field,
  Icon,
  PageTitle,
} from "../shared/ui";
import type { Member } from "../features/groups/types";
export function CreateGroupPage() {
  const { user, createGroup, setNotice } = useApp();
  const navigate = useNavigate();
  const actor: Member = {
    id: user!.id,
    userId: user!.id,
    name: user!.name,
    email: user!.email,
    role: "owner",
  };
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [kind, setKind] = useState("Chuyến đi");
  const [members, setMembers] = useState<Member[]>([
    { ...actor, role: "owner" },
  ]);
  const [newName, setNewName] = useState("");
  const [error, setError] = useState("");
  const add = () => {
    if (!newName.trim()) return;
    setMembers([
      ...members,
      {
        id: crypto.randomUUID(),
        name: newName.trim(),
        email: "",
        role: "member",
      },
    ]);
    setNewName("");
  };
  return (
    <>
      <PageTitle
        title="Tạo nhóm mới"
        subtitle="Đặt tên nhóm và thêm mọi người trước khi ghi khoản chi đầu tiên."
      >
        <Badge tone="sand" icon="FilePenLine">
          BẢN NHÁP
        </Badge>
      </PageTitle>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          setError("");
          try {
            if (!name.trim()) throw new Error("Vui lòng nhập tên nhóm.");
            const newGroup = await createGroup({
              name: name.trim(),
              kind,
              description,
              members: members.slice(1).map((m) => ({ name: m.name })),
            });
            setNotice("Đã tạo nhóm mới.");
            navigate(`/groups/${newGroup.id}`);
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="columns">
          <Card
            title="1. Thông tin cơ bản"
            subtitle="Đặt tên phù hợp với nhóm."
          >
            <Field label="Tên nhóm" hint="Tên hiển thị với tất cả thành viên.">
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Đà Lạt tháng 10"
              />
            </Field>
            <Field label="Mô tả nhóm">
              <textarea
                maxLength={1000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Field>
            <Field label="Loại nhóm">
              <div className="tabs">
                {[
                  ["Chuyến đi", "Plane"],
                  ["Nhà chung", "Home"],
                  ["Khác", "Users1"],
                ].map(([k, icon]) => (
                  <button
                    key={k}
                    type="button"
                    className={kind === k ? "active" : ""}
                    onClick={() => setKind(k)}
                  >
                    <Icon name={icon} /> {k}
                  </button>
                ))}
              </div>
            </Field>
            <div className="row between soft-row">
              <div>
                <p>Đơn vị tiền tệ</p>
                <small>Áp dụng cho toàn bộ nhóm</small>
              </div>
              <Badge tone="cyan">VND · Đồng Việt Nam</Badge>
            </div>
          </Card>
          <Card
            title="2. Thành viên"
            subtitle="Thêm bằng tên, không cần email ngay."
            action={<Badge>{members.length} người</Badge>}
          >
            <div className="field">
              <label htmlFor="new-member-name">Tên thành viên</label>
              <div className="row create-group-member-entry">
                <input
                  id="new-member-name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Nhập tên, ví dụ: Mai"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      add();
                    }
                  }}
                />
                <Button
                  aria-label="Thêm thành viên vào nhóm"
                  icon="Plus"
                  onClick={add}
                />
              </div>
            </div>
            {members.map((m, i) => (
              <div
                className="member-line"
                style={{ margin: "20px 0" }}
                key={m.id}
              >
                <Avatar member={m} />
                <div>
                  <p>{m.name}</p>
                  <small>{i === 0 ? "Bạn · Chủ nhóm" : "Thành viên"}</small>
                </div>
                {i > 0 && (
                  <Button
                    variant="ghost"
                    aria-label={`Xóa ${m.name}`}
                    onClick={() =>
                      setMembers(members.filter((row) => row.id !== m.id))
                    }
                  >
                    <Icon name="X" />
                  </Button>
                )}
              </div>
            ))}
            <ErrorText message={error} />
            <div className="form-footer">
              <Link className="button secondary" to="/groups">
                Hủy
              </Link>
              <Button type="submit" icon="ArrowRight" disabled={busy}>
                Tạo nhóm
              </Button>
            </div>
          </Card>
        </div>
      </form>
    </>
  );
}
