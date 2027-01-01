export interface ListedOption {
  value: string;
  name: string;
  /** One more line about it: the attribute data-line of the option. */
  line: string;
  /** The label of its optgroup. */
  group: string;
}

/** The options of a select element, for the window that searches them. */
export class OptionList {
  /** A native list is good up to this many options. */
  static readonly SHORT = 12;

  readonly options: ListedOption[];

  constructor(select: HTMLSelectElement) {
    this.options = [...select.options]
      .filter((option) => !option.disabled)
      .map((option) => ({
        value: option.value,
        name: option.text,
        line: option.dataset.line ?? '',
        group: option.parentElement instanceof HTMLOptGroupElement ? option.parentElement.label : '',
      }));
  }

  get groups(): string[] {
    return [...new Set(this.options.map((option) => option.group))].filter(Boolean);
  }

  /** The options that have every searched word in the name, the line or the group. */
  find(search: string, group: string): ListedOption[] {
    const words = search.toLocaleLowerCase().split(/\s+/).filter(Boolean);
    return this.options.filter((option) => {
      const text = `${option.name} ${option.line} ${option.group}`.toLocaleLowerCase();
      return (!group || option.group === group) && words.every((word) => text.includes(word));
    });
  }
}
