import { AttendanceSummaryItem } from "../types/attendance.types";

interface AttendanceSummaryProps {
    items: AttendanceSummaryItem[];
}

export default function AttendanceSummary({
    items,
}: AttendanceSummaryProps) {
    return (
        <div className={`flex gap-4 flex-wrap ${items.length >= 4 ? 'justify-between' : 'justify-start'}`}>
            {items.map((item) => (
                <div
                    key={item.title}
                    className="w-full bg-(--soft-white-light) rounded-lg p-4 space-y-3 md:w-[270px] lg:w-[270px]"
                >
                    <p className="text-[14px] font-medium text-(--gray-normal-hover)">
                        {item.title}
                    </p>

                    <h3 className="text-[32px] font-semibold text-(--gray-darker)">
                        {item.value}
                    </h3>

                    <p className="text-[14px] font-medium text-(--gray-normal-hover)">
                        {item.description}
                    </p>
                </div>
            ))}
        </div>
    );
}
