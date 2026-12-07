import {
    Component,
    ElementRef,
    HostBinding,
    HostListener,
    Input,
    OnDestroy,
    Pipe,
    PipeTransform,
    ViewChild,
    booleanAttribute,
    computed,
    forwardRef,
    inject,
    signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { PopupPos, popupPosition } from '../popup';
import { normalizeText } from '../text';

export interface SelectOption {
    value: unknown;
    label: string;
}

interface Row {
    value: unknown;
    label: string;
    isEmpty: boolean;
}

function getPath(item: unknown, path: string): unknown {
    return path.split('.').reduce<unknown>((o, k) => (o == null ? undefined : (o as Record<string, unknown>)[k]), item);
}

/**
 * Biến danh sách dữ liệu thành các lựa chọn cho <app-search-select>.
 *   [options]="users() | toOptions:'id':'fullName'"
 *   [options]="types() | toOptions:'id':'{name} ({abbreviation})'"
 * Tham số thứ hai là tên thuộc tính làm giá trị, tham số thứ ba là tên thuộc tính
 * (hoặc mẫu chứa {thuộc tính}, hoặc một hàm) làm nhãn hiển thị.
 */
@Pipe({ name: 'toOptions' })
export class ToOptionsPipe implements PipeTransform {
    transform(
        list: readonly unknown[] | null | undefined,
        valueKey: string,
        label: string | ((item: unknown) => string)
    ): SelectOption[] {
        if (!list) return [];
        const labelOf =
            typeof label === 'function'
                ? label
                : label.includes('{')
                    ? (item: unknown) =>
                        label
                            .replace(/\{([\w.]+)\}/g, (_m, p: string) => String(getPath(item, p) ?? ''))
                            .replace(/\s*\(\s*\)/g, '')     // bỏ cặp ngoặc rỗng khi thiếu dữ liệu
                    : (item: unknown) => String(getPath(item, label) ?? '');
        return list.map((item) => ({ value: getPath(item, valueKey), label: labelOf(item).trim() }));
    }
}

/**
 * Ô chọn có khung tìm kiếm nhanh (không phân biệt dấu tiếng Việt), thay cho <select>.
 * Dùng được với ngModel như <select>; giá trị là value của lựa chọn.
 */
@Component({
    selector: 'app-search-select',
    providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => SearchSelect), multi: true }],
    template: `
        <button
            type="button"
            class="control"
            [attr.id]="inputId || null"
            [class.placeholder]="!hasValue()"
            [class.open]="open()"
            [disabled]="disabled()"
            aria-haspopup="listbox"
            [attr.aria-expanded]="open()"
            (click)="toggle()"
            (keydown)="onButtonKey($event)"
        >
            <span class="text">{{ hasValue() ? selectedLabel() : placeholder }}</span>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"
                 stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6"></path>
            </svg>
        </button>

        @if (open()) {
            <div
                class="panel"
                [style.top.px]="pos().top"
                [style.bottom.px]="pos().bottom"
                [style.left.px]="pos().left"
                [style.width.px]="pos().width"
                [style.maxHeight.px]="pos().maxHeight"
                (mousedown)="onPanelMouseDown($event)"
            >
                <input
                    #searchBox
                    type="text"
                    class="search"
                    autocomplete="off"
                    placeholder="Tìm kiếm..."
                    [value]="query()"
                    (input)="onQuery($event)"
                    (keydown)="onSearchKey($event)"
                />
                <div class="list" role="listbox">
                    @for (r of rows(); track $index) {
                        <div
                            class="item"
                            role="option"
                            [class.empty]="r.isEmpty"
                            [class.active]="$index === activeIndex()"
                            [class.selected]="isSelected(r)"
                            (mouseenter)="activeIndex.set($index)"
                            (click)="choose(r)"
                        >{{ r.label }}</div>
                    } @empty {
                        <div class="none">Không tìm thấy kết quả</div>
                    }
                </div>
            </div>
        }
    `,
    styles: [
        `
        :host { display: block; position: relative; }
        :host(.inline) { display: inline-block; min-width: 200px; }
        .control {
            width: 100%; box-sizing: border-box; display: flex; align-items: center; justify-content: space-between;
            gap: 8px; padding: 9px 10px; border: 1px solid #c8d0dc; border-radius: 6px; background: #fff;
            color: #1d2939; font-size: 14px; font-family: inherit; text-align: left; cursor: pointer;
        }
        .control .text { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .control.placeholder .text { color: #667085; }
        .control svg { flex-shrink: 0; color: #667085; }
        .control:focus, .control.open { outline: none; border-color: #1f3a68; }
        .control:disabled { background: #f2f4f7; color: #667085; cursor: not-allowed; }
        .panel {
            position: fixed; z-index: 3000; display: flex; flex-direction: column; box-sizing: border-box;
            background: #fff; color: #1d2939; border: 1px solid #d0d5dd; border-radius: 8px;
            box-shadow: 0 10px 28px rgba(16, 24, 40, 0.18); overflow: hidden;
        }
        .search {
            margin: 8px; padding: 8px 10px; border: 1px solid #c8d0dc; border-radius: 6px; font-size: 14px;
            font-family: inherit; background: #fff; color: #1d2939;
        }
        .search:focus { outline: none; border-color: #1f3a68; }
        .list { overflow-y: auto; padding: 0 4px 6px; }
        .item { padding: 8px 10px; border-radius: 6px; font-size: 14px; cursor: pointer; }
        .item.empty { color: #667085; }
        .item.active { background: #eef4ff; }
        .item.selected { font-weight: 600; color: #1f3a68; }
        .none { padding: 12px 10px; color: #667085; font-size: 13px; text-align: center; }
        `,
    ],
})
export class SearchSelect implements ControlValueAccessor, OnDestroy {
    @Input() inputId = '';
    @Input() placeholder = '-- Chọn --';
    /** Giá trị phát ra khi chọn dòng "bỏ chọn" (ứng với <option [ngValue]="null"> hoặc value="" cũ). */
    @Input() emptyValue: unknown = null;
    /** Có dòng "bỏ chọn" (hiển thị chính placeholder) ở đầu danh sách hay không. */
    @Input({ transform: booleanAttribute }) allowEmpty = false;
    @Input({ transform: booleanAttribute })
    @HostBinding('class.inline')
    inline = false;

    private optionsSig = signal<SelectOption[]>([]);
    @Input() set options(v: SelectOption[] | null | undefined) {
        this.optionsSig.set(v ?? []);
    }

    @ViewChild('searchBox') searchBox?: ElementRef<HTMLInputElement>;

    open = signal(false);
    disabled = signal(false);
    query = signal('');
    activeIndex = signal(0);
    pos = signal<PopupPos>({ top: 0, bottom: null, left: 0, width: 240, maxHeight: 320 });

    private current = signal<unknown>(null);
    private host = inject<ElementRef<HTMLElement>>(ElementRef);
    private onChange: (v: unknown) => void = () => { };
    private onTouched: () => void = () => { };
    private scrollHandler = (e: Event) => {
        // Cuộn bên trong danh sách thì giữ nguyên, cuộn nơi khác thì đóng cho khỏi lệch vị trí
        const panel = this.host.nativeElement.querySelector('.panel');
        if (panel && e.target instanceof Node && panel.contains(e.target)) return;
        this.close();
    };

    hasValue = computed(() => this.selected() !== undefined && !this.isEmptyValue(this.current()));

    private selected = computed(() => this.optionsSig().find((o) => Object.is(o.value, this.current())));

    selectedLabel = computed(() => this.selected()?.label ?? '');

    rows = computed<Row[]>(() => {
        const q = normalizeText(this.query().trim());
        const list: Row[] = this.optionsSig()
            .filter((o) => !q || normalizeText(o.label).includes(q))
            .map((o) => ({ value: o.value, label: o.label, isEmpty: false }));
        if (this.allowEmpty && !q) {
            list.unshift({ value: this.emptyValue, label: this.placeholder, isEmpty: true });
        }
        return list;
    });

    private isEmptyValue(v: unknown): boolean {
        return v === null || v === undefined || v === '' || Object.is(v, this.emptyValue);
    }

    isSelected(r: Row): boolean {
        return r.isEmpty ? !this.hasValue() : Object.is(r.value, this.current());
    }

    // ---------- ControlValueAccessor ----------

    writeValue(v: unknown): void {
        this.current.set(v);
    }

    registerOnChange(fn: (v: unknown) => void): void {
        this.onChange = fn;
    }

    registerOnTouched(fn: () => void): void {
        this.onTouched = fn;
    }

    setDisabledState(isDisabled: boolean): void {
        this.disabled.set(isDisabled);
        if (isDisabled) this.close();
    }

    // ---------- Mở / đóng ----------

    toggle() {
        if (this.open()) {
            this.close();
        } else {
            this.openPanel();
        }
    }

    private openPanel() {
        if (this.disabled()) return;
        this.query.set('');
        const rows = this.rows();
        const idx = rows.findIndex((r) => this.isSelected(r));
        this.activeIndex.set(idx >= 0 ? idx : 0);
        this.pos.set(popupPosition(this.host.nativeElement, 320, 220));
        this.open.set(true);
        document.addEventListener('scroll', this.scrollHandler, true);
        setTimeout(() => this.searchBox?.nativeElement.focus());
    }

    close() {
        if (!this.open()) return;
        this.open.set(false);
        document.removeEventListener('scroll', this.scrollHandler, true);
    }

    choose(r: Row) {
        const value = r.isEmpty ? this.emptyValue : r.value;
        this.current.set(value);
        this.onChange(value);
        this.onTouched();
        this.close();
        this.host.nativeElement.querySelector<HTMLButtonElement>('.control')?.focus();
    }

    // ---------- Bàn phím và chuột ----------

    onQuery(event: Event) {
        this.query.set((event.target as HTMLInputElement).value);
        this.activeIndex.set(0);
    }

    onButtonKey(event: KeyboardEvent) {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            this.openPanel();
        }
    }

    onSearchKey(event: KeyboardEvent) {
        const rows = this.rows();
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            this.activeIndex.set(Math.min(this.activeIndex() + 1, rows.length - 1));
            this.scrollActiveIntoView();
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            this.activeIndex.set(Math.max(this.activeIndex() - 1, 0));
            this.scrollActiveIntoView();
        } else if (event.key === 'Enter') {
            event.preventDefault();      // không để Enter gửi cả biểu mẫu
            const row = rows[this.activeIndex()];
            if (row) this.choose(row);
        } else if (event.key === 'Escape' || event.key === 'Tab') {
            this.close();
        }
    }

    private scrollActiveIntoView() {
        setTimeout(() =>
            this.host.nativeElement.querySelector('.item.active')?.scrollIntoView({ block: 'nearest' })
        );
    }

    /** Bấm vào ô tìm kiếm thì giữ focus; bấm vào khoảng trống của khung thì không làm mất focus. */
    onPanelMouseDown(event: MouseEvent) {
        if ((event.target as HTMLElement).tagName !== 'INPUT') event.preventDefault();
    }

    @HostListener('document:mousedown', ['$event'])
    onDocumentMouseDown(event: MouseEvent) {
        if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.close();
    }

    @HostListener('window:resize')
    onResize() {
        this.close();
    }

    ngOnDestroy() {
        document.removeEventListener('scroll', this.scrollHandler, true);
    }
}
