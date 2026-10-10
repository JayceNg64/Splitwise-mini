import { Link } from "react-router-dom";
import { useApp } from "../app/providers";
import { balancesOf } from "../features/settlements/ledger";
import { money } from "../shared/lib/money";
import { Avatar, Badge, Empty, Icon, PageTitle } from "../shared/ui";
export function GroupsPage() {
  const { state, group, user } = useApp();
  const groups = state.groups.map((g) => ({
    group: g,
    balance:
      balancesOf(g).find(
        (b) => b.memberId === g.members.find((m) => m.userId === user?.id)?.id,
      )?.balanceMinor ?? 0,
    total: g.expenses
      .filter((e) => !e.canceled && e.effective !== false)
      .reduce((sum, e) => sum + e.amountMinor, 0),
  }));
  const positive = groups.reduce((sum, g) => sum + Math.max(0, g.balance), 0);
  const negative = groups.reduce((sum, g) => sum + Math.max(0, -g.balance), 0);
  return (
    <>
      <PageTitle
        title="Các nhóm của bạn"
        subtitle="Theo dõi chi phí và số dư của mọi nhóm tại một nơi."
      >
        <Link className="button" to="/groups/new">
          <Icon name="Plus" />
          Tạo nhóm
        </Link>
      </PageTitle>
      <div className="stats">
        <div className="stat">
          <p>NHÓM ĐANG HOẠT ĐỘNG</p>
          <strong>{groups.length}</strong>
          <small>
            {
              groups.filter((g) =>
                balancesOf(g.group).every((b) => b.balanceMinor === 0),
              ).length
            }{" "}
            nhóm đã cân bằng
          </small>
        </div>
        <div className="stat green">
          <p>BẠN CÒN ĐƯỢC NHẬN</p>
          <strong>{money(positive)}</strong>
          <small>Tổng từ các nhóm của bạn</small>
        </div>
        <div className="stat amber">
          <p>BẠN ĐANG NỢ</p>
          <strong>{money(negative)}</strong>
          <small>Tổng từ các nhóm của bạn</small>
        </div>
      </div>
      <div className="row between groups-heading">
        <div>
          <h2>Các nhóm</h2>
          <p className="muted">Chọn nhóm để xem chi phí và hoạt động</p>
        </div>
        <Badge tone="neutral">{groups.length} nhóm</Badge>
      </div>
      <div className="group-grid">
        {groups.map(({ group: g, balance, total }) => (
          <Link
            className="card group-summary"
            key={g.id}
            to={`/groups/${g.id}`}
          >
            <div className="row between">
              <h2>{g.name}</h2>
              <span className="group-open" aria-hidden="true">
                ↗
              </span>
            </div>
            <p className="muted">
              {g.members.length} thành viên · {g.kind}
            </p>
            <div className="avatar-stack">
              {g.members.slice(0, 5).map((m) => (
                <Avatar key={m.id} member={m} size="small" />
              ))}
              {g.members.length > 5 && (
                <span className="avatar small">+{g.members.length - 5}</span>
              )}
            </div>
            <div className="row between group-totals">
              <div>
                <small>Tổng chi</small>
                <p>{money(total)}</p>
              </div>
              {balance === 0 ? (
                <Badge>ĐÃ CÂN BẰNG</Badge>
              ) : (
                <span
                  className={
                    balance > 0 ? "balance-positive" : "balance-negative"
                  }
                >
                  {balance > 0 ? "↙ Được nhận" : "↗ Đang nợ"}{" "}
                  {money(Math.abs(balance))}
                </span>
              )}
            </div>
          </Link>
        ))}
      </div>
      {!groups.length && <Empty>Hãy tạo nhóm đầu tiên.</Empty>}
      {group.id && (
        <div className="invite-banner">
          <Icon name="Link" />
          <div>
            <strong>Mời bạn bè chỉ bằng một liên kết</strong>
            <p>Quản lý thành viên và lời mời của nhóm hiện tại.</p>
          </div>
          <Link className="button secondary" to={`/groups/${group.id}/members`}>
            Quản lý lời mời
          </Link>
        </div>
      )}
    </>
  );
}
