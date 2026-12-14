'use client'

import Button from "@/components/ui/Button/Button"
import InputField from "@/components/ui/InputField/InputField"
import { useEffect, useRef, useState } from "react"
import { profileService } from "@/features/profile/api/profileService"
import { BSRealtyDropdown } from "@bsrealtyllc/design-system"
import MaskIcon from "@/components/ui/MaskIcon"
import { showToast } from "@/lib/toast"

const EmployeeBank = () => {
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    // Bank Details State & Toggle
    const [bankInfo, setBankInfo] = useState({
        accountHolder: '',
        accountNumber: '',
        branchName: '',
        accountType: '',
        bankName: '',
    })
    const [isEditingBank, setIsEditingBank] = useState(false)

    // Fetch profile and bank data on mount
    useEffect(() => {
        async function loadBankData() {
            try {
                setLoading(true);
                const data = await profileService.getProfile();

                setBankInfo({
                    accountHolder: (data as any).account_holder_name,
                    accountNumber: (data as any).account_number,
                    branchName: (data as any).bank_branch_name,
                    accountType: (data as any).account_type || (data as any).acc_type || '',
                    bankName: (data as any).bank_name,
                });
            } catch (err: any) {
                setError(err.message || "Failed to load bank details");
            } finally {
                setLoading(false);
            }
        }
        loadBankData();
    }, []);

    // focus first input field when click edit btn
    const accountHolderRef = useRef<HTMLInputElement>(null);
    useEffect(() => {
        if (isEditingBank) {
            accountHolderRef.current?.focus();
        }
    }, [isEditingBank]);

    // Save handler
    const handleSaveBank = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        try {
            await profileService.updateProfile({
                account_holder_name: bankInfo.accountHolder,
                account_number: bankInfo.accountNumber,
                branch_name: bankInfo.branchName,
                bank_branch_name: bankInfo.branchName,
                account_type: bankInfo.accountType,
                bank_name: bankInfo.bankName,
            } as any);

            setIsEditingBank(false);
            showToast("success", "Saved Successfully", { description: "Bank details updated successfully" });

        } catch (err: any) {
            showToast("error", err.message || "Failed to update bank details");
        }
    };

    if (loading) return <div className="p-4 text-(--gray-normal)">Loading bank details...</div>;
    if (error) return <div className="p-4 text-(--error-normal)">Error: {error}</div>;

    // Reusable Icon Renderer
    const renderMaskIcon = (iconPath: string, size = '14px') => (
        <span style={{
            display: 'inline-block',
            width: size,
            height: size,
            backgroundColor: 'currentColor',
            maskImage: `url(${iconPath})`,
            maskSize: 'contain',
            maskRepeat: 'no-repeat',
            WebkitMaskImage: `url(${iconPath})`,
            WebkitMaskSize: 'contain',
            WebkitMaskRepeat: 'no-repeat'
        }} />
    );

    const formatAccountNumber = (accNum?: string | number | null): string => {
        const value = String(accNum ?? "").trim();
        if (!value) return "-";

        // Too short to have middle characters to mask
        if (value.length <= 5) {
            return value;
        }

        const firstThree = value.slice(0, 3);
        const lastTwo = value.slice(-2);
        const middleCount = value.length - 5; // total length minus first 3 and last 2

        return `${firstThree}${"*".repeat(middleCount)}${lastTwo}`;
    };

    return (
        <div className="flex flex-col gap-4 pb-4">
            {/* Bank Details */}
            <div className="flex flex-col gap-4 p-3">
                <div className="flex justify-between items-center">
                    <div className="flex gap-2">
                        <div className="flex justify-center items-center bg-(--blue-sky-light) rounded-full h-7 w-7 text-(--blue-salt)">
                            {renderMaskIcon('/icons/building-bank.svg', '20px')}
                        </div>
                        <h1 className="text-[16px] font-semibold text-(--gray-darker)">
                            Bank Details
                        </h1>
                    </div>

                    {isEditingBank ? (
                        <div className="flex gap-2">

                            <Button
                                type="submit"
                                size="xs"
                                form="bank-info-form"
                            >
                                Save Changes
                            </Button>
                        </div>
                    ) : (
                        <button
                            className="text-[14px] text-(--blue-dark-normal) font-medium flex items-center gap-1 hover:text-(--blue-dark-hover)"
                            onClick={() => setIsEditingBank(true)}
                        >
                            <MaskIcon src="/icons/edit-pencil.svg" size="14px" />
                            Edit
                        </button>
                    )}
                </div>

                <form id="bank-info-form" onSubmit={handleSaveBank} className="overflow-visible">
                    {/* Account Holder Name */}
                    <div className="flex border-b border-(--neutral-light) justify-between py-3 gap-[6px] sm:items-center sm:gap-[16px] max-sm:flex-col">
                        <label htmlFor="acc-holder" className="text-[14px] font-medium text-(--gray-darker)">
                            Account Holder Name
                        </label>
                        <div className="max-sm:w-full">
                            <input ref={accountHolderRef} className="outline-none w-90 max-sm:w-full ring-0 focus:border-0 focus:outline-none focus:ring-0 active:border-0 hover:border-0 text-end text-[14px] font-medium text-(--white-darker) mr-0"
                                id="acc-holder"
                                type="text"
                                value={bankInfo.accountHolder}
                                onChange={(e) => setBankInfo({ ...bankInfo, accountHolder: e.target.value })}
                                disabled={!isEditingBank} />
                        </div>

                    </div>

                    {/* Account Number */}
                    <div className="flex border-b border-(--neutral-light) justify-between py-3 gap-[6px] sm:items-center sm:gap-[16px] max-sm:flex-col">
                        <label htmlFor="acc-num" className="text-[14px] font-medium text-(--gray-darker)">
                            Account Number
                        </label>
                        <div className="max-sm:w-full">
                            <input className="outline-none w-90 max-sm:w-full ring-0 focus:border-0 focus:outline-none focus:ring-0 active:border-0 hover:border-0 text-end text-[14px] font-medium text-(--white-darker) mr-0"
                                id="acc-num"
                                type="text"
                                value={
                                    isEditingBank
                                        ? (bankInfo?.accountNumber ?? "")
                                        : formatAccountNumber(bankInfo?.accountNumber)
                                }
                                onChange={(e) =>
                                    setBankInfo((prev) => ({
                                        ...prev,
                                        accountNumber: e.target.value,
                                    }))
                                }
                                disabled={!isEditingBank}
                            />
                        </div>
                    </div>

                    {/* Bank Name */}
                    <div className="flex border-b border-(--neutral-light) justify-between py-3 gap-[6px] sm:items-center sm:gap-[16px] max-sm:flex-col">
                        <label htmlFor="bank-name" className="text-[14px] font-medium text-(--gray-darker)">
                            Bank Name
                        </label>
                        <div className="max-sm:w-full">
                            <input className="outline-none w-90 max-sm:w-full ring-0 focus:border-0 focus:outline-none focus:ring-0 active:border-0 hover:border-0 text-end text-[14px] font-medium text-(--white-darker) mr-0"
                                id="bank-name"
                                type="text"
                                value={bankInfo.bankName}
                                onChange={(e) => setBankInfo({ ...bankInfo, bankName: e.target.value })}
                                disabled={!isEditingBank} />
                        </div>

                    </div>

                    {/* Branch Name */}
                    <div className="flex border-b border-(--neutral-light) justify-between py-3 gap-[6px] sm:items-center sm:gap-[16px] max-sm:flex-col">
                        <label htmlFor="branch" className="text-[14px] font-medium text-(--gray-darker)">
                            Branch Name
                        </label>
                        <div className="max-sm:w-full">
                            <input className="outline-none w-90 max-sm:w-full ring-0 focus:border-0 focus:outline-none focus:ring-0 active:border-0 hover:border-0 text-end text-[14px] font-medium text-(--white-darker) mr-0"
                                id="branch"
                                type="text"
                                value={bankInfo.branchName}
                                onChange={(e) => setBankInfo({ ...bankInfo, branchName: e.target.value })}
                                disabled={!isEditingBank} />
                        </div>
                    </div>

                    {/* Account Type */}
                    <div className=" flex justify-between py-3 gap-[6px] sm:items-center sm:gap-[16px] max-sm:flex-col">
                        <label htmlFor="acc-type" className="text-[14px] font-medium text-(--gray-darker)">
                            Account Type
                        </label>
                        {isEditingBank ? (
                            <div className="max-sm:w-full">
                                <BSRealtyDropdown
                                    className="w-50! max-sm:w-full! [&_.bsr-dropdown\_input-wrapper]:border-none! [&_.bsr-dropdown\_input-wrapper]:h-9! [&_.bsr-dropdown\_input-wrapper]:p-0!  [&_.bsr-dropdown\_input]:h-full! [&_.bsr-dropdown\_input]:text-(--white-darker)! [&_.bsr-dropdown\_input]:text-end!"
                                    value={bankInfo.accountType}
                                    onChange={(val: string) => setBankInfo({ ...bankInfo, accountType: val })}
                                    options={[
                                        { label: 'Saving', value: 'saving' },
                                        { label: 'Current', value: 'current' },
                                        { label: 'Salary', value: 'salary' }
                                    ]}
                                />
                            </div>
                        ) : (
                            <p className="text-[14px] font-medium text-(--white-darker) capitalize">{bankInfo.accountType || '-'}</p>
                        )}
                    </div>
                </form>
            </div>
        </div >
    )
}

export default EmployeeBank