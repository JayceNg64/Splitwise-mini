import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDemo } from "../app/providers";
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
import type { Group, Member } from "../features/groups/types";
export function CreateGroupPage() {
  const { state, group, update, setNotice } = useDemo();
  const navigate = useNavigate();
  const actor =
    group.members.find((m) => m.id === state.actorId) ?? group.members[0];
  const [name, setName] = useState("");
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
        onSubmit={(e) => {
          e.preventDefault();
          try {
            if (!name.trim()) throw new Error("Vui lòng nhập tên nhóm.");
            const newGroup: Group = {
              id: crypto.randomUUID(),
              name: name.trim(),
              kind,
              currency: "VND",
              members,
              expenses: [],
              settlements: [],
              version: 1,
              activity: ["Đã tạo nhóm"],
            };
            update((s) => ({
              ...s,
              selectedGroupId: newGroup.id,
              actorId: actor.id,
              groups: [...s.groups, newGroup],
            }));
            setNotice("Đã tạo nhóm mới.");
            navigate(`/groups/${newGroup.id}`);
          } catch (e) {
            setError((e as Error).message);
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
            <div className="row">
              <Field label="Tên thành viên">
                <input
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
              </Field>
              <Button
                aria-label="Thêm thành viên vào nhóm"
                icon="Plus"
                onClick={add}
              />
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
              <Button type="submit" icon="ArrowRight">
                Tạo nhóm
              </Button>
            </div>
          </Card>
        </div>
      </form>
    </>
  );
}
