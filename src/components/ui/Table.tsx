import { ReactNode } from "react";

export interface TableColumn<T> {
    key: keyof T | string;
    title: string;
    render?: (row: T) => ReactNode;
    headerRender?: () => ReactNode;
    width?: string;
    align?: 'left' | 'center' | 'right';
    className?: string;
}
export interface TableProps<T> {
    columns: TableColumn<T>[];
    data: T[];
    rowKey: keyof T;
    loading?: boolean;
    emptyMessage?: string;
    rowClassName?: (row: T) => string;
}

export const Table = <T,>({
    columns,
    data,
    rowKey,
    loading = false,
    emptyMessage = 'No records found.',
    rowClassName,
}: TableProps<T>) => {
    if (loading) {
        return (
            <div className="flex items-center justify-center p-8 text-(--gray-normal)">
                Loading...
            </div>
        );
    }

    return (
        <div className="w-full overflow-x-auto rounded-lg">
            <table className="w-full border-separate border-spacing-0 text-left">
                <thead className="bg-(--soft-white-normal)">
                    <tr>
                        {columns.map((column, index) => (
                            <th
                                key={String(column.key)}
                                style={{ width: column.width }}
                                className={`px-4 py-3 leading-5 text-[14px] text-(--gray-dark-active) font-semibold ${column.className ?? ''}
                    ${index === 0 ? 'rounded-l-lg' : ''}
                    ${index === columns.length - 1 ? 'rounded-r-lg' : ''}
                `}
                            >
                                {column.headerRender
                                    ? column.headerRender()
                                    : column.title}
                            </th>
                        ))}
                    </tr>
                </thead>

                <tbody>
                    {/* 8px gap between header and body */}
                    <tr aria-hidden="true">
                        <td
                            colSpan={columns.length}
                            className="h-2 p-0 border-0"
                        />
                    </tr>
                    {data.length > 0 ? (
                        data.map((row, rowIndex) => (
                            <tr
                                key={String(row[rowKey])}
                                className={`group ${rowClassName?.(row) ?? ''}`}
                            >
                                {
                                    columns.map((column, colIndex) => (
                                        <td
                                            key={String(column.key)}
                                            className={`px-5 py-4 transition-colors 
                                                ${column.className ?? ''}
                                                ${rowIndex !== data.length - 1 ? 'border-b border-(--gray-light-hover) group-hover:border-transparent' : ''} 
                                                group-hover:bg-(--blue-sky-light)
                                                 ${colIndex === 0 ? 'group-hover:rounded-l-lg' : ''}
                        ${colIndex === columns.length - 1 ? 'group-hover:rounded-r-lg' : ''}
                                                ${column.align === 'center'
                                                    ? 'text-center'
                                                    : column.align === 'right'
                                                        ? 'text-right'
                                                        : 'text-left'
                                                }
                                        ${colIndex == 0 ? 'text-[14px] font-semibold text-(--gray-darker)' : 'text-[14px] font-medium text-(--gray-normal-active)'}
                                       
                                        `}
                                        >
                                            {column.render
                                                ? column.render(row)
                                                : String(
                                                    (row as Record<string, unknown>)[
                                                    String(column.key)
                                                    ] ?? '-'
                                                )}
                                        </td>
                                    ))
                                }
                            </tr>
                        ))
                    ) : (
                        <tr>
                            <td
                                colSpan={columns.length}
                                className="px-4 py-5 text-center text-[16px] text-(--gray-normal) font-medium"
                            >
                                {emptyMessage}
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div >
    );
}
