import { Link } from "react-router-dom";
import { useApp } from "../app/providers";
import { balancesOf } from "../features/settlements/ledger";
import { BalanceList } from "../features/balances/BalanceList";
import { ExpenseList } from "../features/expenses/ExpenseList";
import { money, signedMoney } from "../shared/lib/money";
import { Card, PageTitle, Icon, Notice } from "../shared/ui";
export function GroupOverviewPage() {
  const { group, state } = useApp();
  const active = group.expenses.filter(
    (e) => !e.canceled && e.effective !== false,
  );
  const total = active.reduce((a, e) => a + BigInt(e.amountMinor), 0n);
  const paid = active
    .flatMap((e) => e.payers)
    .filter((p) => p.memberId === state.actorId)
    .reduce((a, p) => a + BigInt(p.amountMinor), 0n);
  const balance =
    balancesOf(group).find((b) => b.memberId === state.actorId)?.balanceMinor ??
    0;
  const base = `/groups/${group.id}`;

  return (
    <>
      <PageTitle
        title={group.name}
        subtitle={`${group.members.length} thành viên · VND`}
      >
        <Link
          className="button secondary members-action"
          to={`${base}/members`}
        >
          <Icon name="Users" /> Thành viên
        </Link>
        <Link className="button secondary" to={`${base}/settlements/new`}>
          <Icon name="ArrowLeftRight1" />
          Khai báo hoàn trả
        </Link>
        <Link className="button" to={`${base}/expenses/new`}>
          <Icon name="Plus" />
          Thêm khoản chi
        </Link>
      </PageTitle>
      <div className="stats">
        <div className="stat">
          <p>TỔNG CHI TIÊU</p>
          <strong>{money(total)}</strong>
          <small>{active.length} khoản chi</small>
        </div>
        <div className="stat cyan">
          <p>BẠN ĐÃ THANH TOÁN</p>
          <strong>{money(paid)}</strong>
          <small>
            {total
              ? ((Number(paid) / Number(total)) * 100)
                  .toFixed(1)
                  .replace(".", ",")
              : 0}
            % tổng chi
          </small>
        </div>
        <div className="stat green">
          <p>SỐ DƯ CỦA BẠN</p>
          <strong>{signedMoney(balance)}</strong>
          <small>
            {balance > 0
              ? "Bạn còn được nhận"
              : balance < 0
                ? "Bạn cần hoàn trả"
                : "Bạn đã cân bằng"}
          </small>
        </div>
      </div>
      <div className="columns wide">
        <Card
          title="Chi tiêu gần đây"
          subtitle="Hoạt động mới nhất trong nhóm"
          action={
            <Link className="link-text" to={`${base}/expenses`}>
              Xem tất cả
            </Link>
          }
        >
          <hr className="divider" />
          <ExpenseList expenses={active.slice(0, 4)} />
        </Card>
        <Card
          title="Số dư hiện tại"
          subtitle={`Phiên bản sổ #${group.version} · vừa cập nhật`}
        >
          <BalanceList />
          <Notice
            title="Xem phương án hoàn trả theo sổ hiện tại"
            icon="WandSparkles"
          >
            <span>Dựa trên số dư ở phiên bản sổ #{group.version}.</span>
            <Link
              className="button secondary full"
              style={{ marginTop: 12 }}
              to={`${base}/settlements`}
            >
              Xem gợi ý
            </Link>
          </Notice>
        </Card>
      </div>
    </>
  );
}
