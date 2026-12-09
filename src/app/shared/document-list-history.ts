import { WritableSignal } from '@angular/core';

type FilterValue = string | number | boolean | null;
interface ListSnapshot {
    path: string;
    filters: Record<string, FilterValue>;
    page: number;
    size: number;
    advanced: boolean;
}

interface ListPage {
    page: WritableSignal<number>;
    size: WritableSignal<number>;
    showAdvanced: boolean;
}

// Store only applied search criteria in the current browser history entry.
export class DocumentListHistory<K extends string> {
    current?: ListSnapshot;

    constructor(private path: string, private fields: readonly K[]) {}

    restore(list: ListPage & Record<K, FilterValue>) {
        const saved: ListSnapshot | undefined = history.state?.documentSearch;
        if (saved?.path !== this.path || !saved.filters) return;
        const fields: Record<K, FilterValue> = list;
        for (const field of this.fields) {
            if (Object.hasOwn(saved.filters, field)) fields[field] = saved.filters[field];
        }
        list.page.set(saved.page);
        list.size.set(saved.size);
        list.showAdvanced = saved.advanced;
    }

    save(list: ListPage & Record<K, FilterValue>) {
        const filters: Record<string, FilterValue> = {};
        for (const field of this.fields) filters[field] = list[field];
        this.write({ path: this.path, filters, page: list.page(), size: list.size(), advanced: list.showAdvanced });
    }

    setAdvanced(advanced: boolean) {
        if (this.current) this.write({ ...this.current, advanced });
    }

    private write(snapshot: ListSnapshot) {
        this.current = snapshot;
        history.replaceState({ ...history.state, documentSearch: snapshot }, '');
    }
}
