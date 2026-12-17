import { describe, expect, it, vi } from "vitest";
import InputField from "./InputField";
import { fireEvent, render, screen } from "@testing-library/react";

describe('InputField', () => {
    it('Display controlled input value', () => {
        render(
            <InputField value="Prem" onChange={vi.fn()} />
        );

        expect(
            screen.getByDisplayValue('Prem')
        ).toBeInTheDocument();
    });

    it('call onChange when controlled input changes', () => {
        let changedValue = '';

        const handleChange = vi.fn((event) => {
            changedValue = event.target.value;
        });

        const { rerender } = render(
            <InputField value="" onChange={handleChange} />
        );

        const input = screen.getByPlaceholderText('Input placeholder');

        fireEvent.change(input, {
            target: { value: 'Prem' }
        });

        expect(handleChange).toHaveBeenCalledTimes(1);
        expect(changedValue).toBe('Prem');

        // Simulate parent updating the controlled value.
        rerender(
            <InputField value="Prem" onChange={handleChange} />
        );

        expect(input).toHaveValue('Prem');
    });
    it('disable input when disabled is true', () => {
        render(<InputField disabled />);

        expect(
            screen.getByPlaceholderText('Input placeholder')
        ).toBeDisabled();
    });

    it('display error message', () => {
        render(
            <InputField
                variant="error"
                errorMessage="Name is required"
            />
        );

        expect(
            screen.getByRole('alert')
        ).toHaveTextContent('Name is required');
    });

    it('display success message', () => {
        render(
            <InputField
                variant="success"
                successMessage="Input is valid"
            />
        );

        expect(
            screen.getByRole('status')
        ).toHaveTextContent('Input is valid');
    });

    it('render password input', () => {
        render(
            <InputField
                type="password"
                showPasswordToggle
            />
        );

        expect(
            screen.getByPlaceholderText('Input placeholder')
        ).toHaveAttribute('type', 'password');
    });

    it('show password when visibility button is clicked', () => {
        render(
            <InputField
                type="password"
                showPasswordToggle
                defaultValue="password123"
            />
        );

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Show password',
            })
        );

        expect(
            screen.getByPlaceholderText('Input placeholder')
        ).toHaveAttribute('type', 'text');
    });


})