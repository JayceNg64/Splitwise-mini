import { useDemo } from "../../app/providers";
import { balancesOf } from "../settlements/ledger";
import { Avatar, Badge } from "../../shared/ui";
import { money } from "../../shared/lib/money";
export function BalanceList() {
  const { group } = useDemo();
  const balances = balancesOf(group);
  return (
    <>
      {group.members.map((m) => {
        const amount = balances.find((b) => b.memberId === m.id)!.balanceMinor;
        return (
          <div className="balance-row" key={m.id}>
            <Avatar member={m} />
            <div>
              <p>{m.name}</p>
              <Badge
                tone={amount < 0 ? "red" : "green"}
                icon={amount < 0 ? "ArrowUpRight" : "ArrowDownLeft"}
              >
                {amount < 0
                  ? "Đang nợ"
                  : amount > 0
                    ? "Còn được nhận"
                    : "Đã cân bằng"}
              </Badge>
            </div>
            <span className={`amount ${amount < 0 ? "negative" : "positive"}`}>
              {money(Math.abs(amount))}
            </span>
          </div>
        );
      })}
    </>
  );
}
