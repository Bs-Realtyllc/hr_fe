
import MaskIcon from '@/components/ui/MaskIcon';

interface SearchBoxProps {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    className?: string;
    onSearch?: () => void;
}

export default function SearchBox({
    value,
    onChange,
    placeholder = 'Search...',
    className = '',
    onSearch,
}: SearchBoxProps) {
    return (
        <div
            className={`flex items-center gap-2 rounded-lg p-3 bg-(--soft-white-light) ${className}`}
        >
            <MaskIcon src="/icons/search.svg" size={20} />

            <input
                type="text"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                onKeyDown={(e) => {
                    if (e.key === 'Enter') onSearch?.();
                }}
                placeholder={placeholder}
                className="w-full outline-none bg-transparent text-[14px] leading-5 text-(--gray-darker) placeholder:text-(--soft-white-dark-hover)"
            />
        </div>
    );
}
