import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Button from "./Button";

describe('Button', () => {
    it('Render button with default text', () => {
        render(<Button />);

        expect(screen.getByRole('button', { name: 'Button' })).toBeInTheDocument()
    })

    it('Primary variant by default', () => {
        render(<Button>Submit</Button>);

        expect(screen.getByRole('button')).toHaveClass(
            'button--primary'
        );
    });

    it('Apply secondary variant', () => {
        render(
            <Button variant="secondary">Cancel</Button>
        );

        expect(screen.getByRole('button')).toHaveClass(
            'button--secondary'
        );
    });

    it('Apply text variant', () => {
        render(
            <Button variant="text">Learn More</Button>
        );

        expect(screen.getByRole('button')).toHaveClass(
            'button--text'
        );
    });

    it('Apply medium size by default', () => {
        render(<Button>Submit</Button>);

        expect(screen.getByRole('button')).toHaveClass(
            'button--medium'
        );
    });

    it.each([
        'xs',
        'xs-medium',
        'small',
        'medium',
        'large',
        'xl',
        '2xl',
    ] as const)(
        'Apply %s size',
        (size) => {
            render(<Button size={size}>Submit</Button>);

            expect(screen.getByRole('button')).toHaveClass(
                `button--${size}`
            );
        }
    );

    it('Disabled when disabled prop is true', () => {
        render(<Button disabled>Submit</Button>);

        expect(screen.getByRole('button')).toBeDisabled();
    });

    it('Call onClick when button is clicked', () => {
        const handleClick = vi.fn();

        render(
            <Button onClick={handleClick}>Submit</Button>
        );

        fireEvent.click(
            screen.getByRole('button', { name: 'Submit' })
        );

        expect(handleClick).toHaveBeenCalledTimes(1);
    });
})