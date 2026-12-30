import Select from 'react-select';

export interface SelectOption { id: string; name: string }

interface SearchSelectProps {
    id?: string;
    label: string;
    placeholder: string;
    options: readonly SelectOption[];
    value: string | null;
    onChange: (id: string | null) => void;
    disabled?: boolean;
}

/** Searchable select styled like Bootstrap's own (see styles/search-select.css). */
export function SearchSelect({ id, label, placeholder, options, value, onChange, disabled }: SearchSelectProps) {
    return (
        <Select<SelectOption>
            unstyled
            className="search-select"
            classNamePrefix="search-select"
            inputId={id}
            aria-label={label}
            placeholder={placeholder}
            options={options}
            getOptionLabel={option => option.name}
            getOptionValue={option => option.id}
            value={options.find(option => option.id === value) ?? null}
            onChange={option => onChange(option?.id ?? null)}
            isDisabled={disabled}
            menuPortalTarget={document.body}
            menuPlacement="auto"
            noOptionsMessage={() => 'No results found'}
        />
    );
}
