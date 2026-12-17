import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import SearchBox from "./SearchBox";

vi.mock('@/components/ui/MaskIcon', () => ({
    default: () => <span data-testid="search-icon" />,
}));

describe("SearchBox", () => {
    const defaultProps = {
        value: '',
        onChange: vi.fn(),
    };

    it('render search input', () => {
        render(<SearchBox {...defaultProps} />);

        expect(
            screen.getByPlaceholderText('Search...')
        ).toBeInTheDocument();
    });

    it('display the provided input value', () => {
        render(
            <SearchBox
                {...defaultProps}
                value="Prem"
            />
        );

        expect(
            screen.getByDisplayValue('Prem')
        ).toBeInTheDocument();
    });

    it('call onChange when user types', () => {
        const onChange = vi.fn();

        render(
            <SearchBox
                value=""
                onChange={onChange}
            />
        );

        fireEvent.change(
            screen.getByPlaceholderText('Search...'),
            { target: { value: 'Prem' } }
        );

        expect(onChange).toHaveBeenCalledWith('Prem');
        expect(onChange).toHaveBeenCalledTimes(1);
    });

    it('call onSearch when Enter key is pressed', () => {
        const onSearch = vi.fn();

        render(
            <SearchBox
                {...defaultProps}
                onSearch={onSearch}
            />
        );

        fireEvent.keyDown(
            screen.getByPlaceholderText('Search...'),
            { key: 'Enter' }
        );

        expect(onSearch).toHaveBeenCalledTimes(1);
    });

    it('not call onSearch when another key is pressed', () => {
        const onSearch = vi.fn();

        render(
            <SearchBox
                {...defaultProps}
                onSearch={onSearch}
            />
        );

        fireEvent.keyDown(
            screen.getByPlaceholderText('Search...'),
            { key: 'a' }
        );

        expect(onSearch).not.toHaveBeenCalled();
    });

    it('not throw an error when Enter is pressed without onSearch', () => {
        render(<SearchBox {...defaultProps} />);

        expect(() => {
            fireEvent.keyDown(
                screen.getByPlaceholderText('Search...'),
                { key: 'Enter' }
            );
        }).not.toThrow();
    });

})