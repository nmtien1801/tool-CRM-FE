import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, X, Check } from 'lucide-react';

export default function SearchableSelect({
    options = [],
    value,
    onChange,
    placeholder = 'Chọn...',
    className = '',
    disabled = false,
    clearable = true,
    emptyText = 'Không có dữ liệu',
    allowCustomValue = false,
    // MỚI: true => chọn nhiều. Khi đó `value` là mảng và `onChange` nhận về mảng.
    multiple = false,
    optionLabel = (option) => option?.label ?? option?.value ?? '',
    optionValue = (option) => option?.value ?? option?.label ?? '',
    formatOptionLabel,
}) {
    const [isOpen, setIsOpen] = useState(false);
    const [query, setQuery] = useState('');
    const wrapperRef = useRef(null);

    useEffect(() => {
        if (disabled) {
            setIsOpen(false);
            setQuery('');
        }
    }, [disabled]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
                setIsOpen(false);
                setQuery('');
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Chuẩn hoá giá trị đang chọn về mảng chuỗi (dùng cho chế độ multiple)
    const selectedValues = useMemo(() => {
        if (!multiple) return [];
        if (Array.isArray(value)) return value.map((v) => String(v));
        if (value === '' || value === null || value === undefined) return [];
        return [String(value)];
    }, [multiple, value]);

    const filteredOptions = useMemo(() => {
        const normalizedQuery = query.trim().toLowerCase();
        if (!normalizedQuery) return options;

        return options.filter((option) => {
            const label = String(optionLabel(option) || '').toLowerCase();
            const val = String(optionValue(option) || '').toLowerCase();
            return label.includes(normalizedQuery) || val.includes(normalizedQuery);
        });
    }, [options, query, optionLabel, optionValue]);

    const selectedLabel = useMemo(() => {
        if (multiple) {
            if (selectedValues.length === 0) return '';
            const labels = selectedValues.map((sv) => {
                const matched = options.find((option) => String(optionValue(option)) === sv);
                if (!matched) return sv;
                return formatOptionLabel ? formatOptionLabel(matched) : optionLabel(matched);
            });
            // 1-2 mục thì hiện tên, nhiều hơn thì hiện số lượng cho gọn
            return labels.length <= 2 ? labels.join(', ') : `Đã chọn ${labels.length}`;
        }
        const matchedOption = options.find((option) => String(optionValue(option)) === String(value));
        if (!matchedOption) return allowCustomValue && value != null ? String(value) : '';
        return formatOptionLabel ? formatOptionLabel(matchedOption) : optionLabel(matchedOption);
    }, [multiple, selectedValues, options, value, optionLabel, optionValue, formatOptionLabel, allowCustomValue]);

    const customValue = query.trim();
    const hasExactMatch = customValue && options.some((option) => (
        [optionLabel(option), optionValue(option)]
            .some((optionValueToMatch) => String(optionValueToMatch || '').trim().toLowerCase() === customValue.toLowerCase())
    ));
    const showCustomValue = allowCustomValue && customValue && !hasExactMatch;

    const hasValue = multiple
        ? selectedValues.length > 0
        : value !== '' && value !== null && value !== undefined;
    const showClear = clearable && hasValue && !disabled;

    const handleSelect = (nextValue) => {
        if (disabled) return;

        if (multiple) {
            // Option có value rỗng (vd: "Tất cả ...") => bỏ chọn hết
            if (nextValue === '' || nextValue === null || nextValue === undefined) {
                onChange?.([]);
                setIsOpen(false);
                setQuery('');
                return;
            }
            const key = String(nextValue);
            const next = selectedValues.includes(key)
                ? selectedValues.filter((v) => v !== key)
                : [...selectedValues, key];
            onChange?.(next);
            // Giữ dropdown mở để chọn tiếp, chỉ xoá ô tìm kiếm
            setQuery('');
            return;
        }

        onChange?.(nextValue);
        setIsOpen(false);
        setQuery('');
    };

    const handleClear = (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (disabled) return;
        onChange?.(multiple ? [] : '');
        setIsOpen(false);
        setQuery('');
    };

    return (
        <div
            ref={wrapperRef}
            className={`relative ${disabled ? 'cursor-not-allowed select-none' : ''} ${className}`.trim()}
        >
            <div className={`relative ${disabled ? 'pointer-events-none' : ''}`}>
                <input
                    type="text"
                    disabled={disabled}
                    value={isOpen ? query : (selectedLabel || '')}
                    placeholder={isOpen && multiple && selectedLabel ? selectedLabel : placeholder}
                    onFocus={() => {
                        if (!disabled) setIsOpen(true);
                    }}
                    onClick={() => {
                        if (!disabled) setIsOpen(true);
                    }}
                    onChange={(event) => {
                        if (!disabled) {
                            setQuery(event.target.value);
                            setIsOpen(true);
                        }
                    }}
                    className={`w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed disabled:border-slate-200 ${showClear ? 'pr-14' : 'pr-9'}`}
                />

                {showClear && (
                    <button
                        type="button"
                        tabIndex={-1}
                        title="Xóa lựa chọn"
                        aria-label="Xóa lựa chọn"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={handleClear}
                        className="absolute right-8 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-slate-400 hover:text-rose-500 hover:bg-slate-100 transition-colors"
                    >
                        <X className="w-3.5 h-3.5" />
                    </button>
                )}

                <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
            </div>

            {isOpen && !disabled && (
                <div className="absolute z-20 mt-1 w-full rounded-xl border border-slate-200 bg-white shadow-lg max-h-56 overflow-auto">
                    {showCustomValue && (
                        <button
                            type="button"
                            onClick={() => handleSelect(customValue)}
                            className="flex w-full items-center px-3 py-2 text-left text-xs font-medium text-indigo-700 hover:bg-indigo-50"
                        >
                            Dùng "{customValue}"
                        </button>
                    )}
                    {filteredOptions.length > 0 ? (
                        filteredOptions.map((option, index) => {
                            const nextValue = optionValue(option);
                            const label = formatOptionLabel ? formatOptionLabel(option) : optionLabel(option);
                            const isEmptyOption = nextValue === '' || nextValue === null || nextValue === undefined;
                            const isSelected = multiple
                                ? (isEmptyOption ? selectedValues.length === 0 : selectedValues.includes(String(nextValue)))
                                : String(nextValue) === String(value);

                            return (
                                <button
                                    key={`${nextValue}-${index}`}
                                    type="button"
                                    onClick={() => handleSelect(nextValue)}
                                    className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs transition ${isSelected ? 'bg-indigo-50 text-indigo-700' : 'text-slate-700 hover:bg-slate-50'}`}
                                >
                                    {multiple && !isEmptyOption ? (
                                        <span className="flex items-center gap-2">
                                            <span
                                                className={`flex h-3.5 w-3.5 items-center justify-center rounded border ${isSelected ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-slate-300 bg-white'}`}
                                            >
                                                {isSelected && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
                                            </span>
                                            <span>{label}</span>
                                        </span>
                                    ) : (
                                        <span>{label}</span>
                                    )}
                                    {isSelected && !(multiple && !isEmptyOption) && (
                                        <span className="text-[10px] font-semibold">✓</span>
                                    )}
                                </button>
                            );
                        })
                    ) : !showCustomValue ? (
                        <div className="px-3 py-2 text-xs text-slate-400">{emptyText}</div>
                    ) : null}
                </div>
            )}
        </div>
    );
}