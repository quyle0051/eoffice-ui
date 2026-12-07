import {
    Component,
    ElementRef,
    HostBinding,
    HostListener,
    Input,
    OnDestroy,
    booleanAttribute,
    computed,
    forwardRef,
    inject,
    signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { PopupPos, popupPosition } from '../popup';

interface DayCell {
    iso: string;
    day: number;
    inMonth: boolean;
    today: boolean;
    selected: boolean;
}

const pad = (n: number) => String(n).padStart(2, '0');
const toIso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

/** Chuỗi "dd/MM/yyyy" đầy đủ và hợp lệ thì trả "yyyy-MM-dd", ngược lại trả ''. */
function parseDisplay(text: string): string {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
    if (!m) return '';
    const d = Number(m[1]);
    const mo = Number(m[2]);
    const y = Number(m[3]);
    if (y < 1900 || y > 2200 || mo < 1 || mo > 12 || d < 1) return '';
    const daysInMonth = new Date(y, mo, 0).getDate();   // tự xử lý năm nhuận
    return d <= daysInMonth ? toIso(y, mo, d) : '';
}

/** "yyyy-MM-dd" (hoặc chuỗi ISO có giờ) thì trả "dd/MM/yyyy". */
function isoToDisplay(iso: string | null | undefined): string {
    if (!iso) return '';
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
    return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

/**
 * Ô nhập ngày luôn hiển thị dạng dd/MM/yyyy (không phụ thuộc ngôn ngữ trình duyệt), có lịch chọn.
 * Giá trị trao đổi với ngModel vẫn là chuỗi "yyyy-MM-dd" như ô type="date" cũ,
 * nên các trang dùng nó không phải đổi logic. Chưa nhập đủ hoặc nhập sai thì giá trị là ''.
 */
@Component({
    selector: 'app-date-input',
    providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => DateInput), multi: true }],
    template: `
        <div class="box" [class.invalid]="invalid()" [class.compact]="compact" [class.disabled]="disabled()">
            <input
                type="text"
                inputmode="numeric"
                autocomplete="off"
                maxlength="10"
                [attr.id]="inputId || null"
                [placeholder]="placeholder"
                [value]="text()"
                [disabled]="disabled()"
                [title]="invalid() ? 'Ngày không hợp lệ, vui lòng nhập dạng dd/MM/yyyy' : ''"
                (input)="onInput($event)"
                (blur)="onBlur()"
                (paste)="onPaste($event)"
            />
            <button
                type="button"
                class="cal-btn"
                tabindex="-1"
                aria-label="Chọn ngày từ lịch"
                [disabled]="disabled()"
                (click)="toggleCalendar()"
            >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"
                     stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <rect x="3" y="5" width="18" height="16" rx="2"></rect>
                    <path d="M16 3v4M8 3v4M3 10h18"></path>
                </svg>
            </button>

            @if (open()) {
                <div
                    class="popup"
                    [style.top.px]="pos().top"
                    [style.bottom.px]="pos().bottom"
                    [style.left.px]="pos().left"
                    (mousedown)="$event.preventDefault()"
                >
                    <div class="head">
                        <button type="button" aria-label="Năm trước" (click)="shift(-12)">«</button>
                        <button type="button" aria-label="Tháng trước" (click)="shift(-1)">‹</button>
                        <span class="title">Tháng {{ viewMonth() + 1 }} / {{ viewYear() }}</span>
                        <button type="button" aria-label="Tháng sau" (click)="shift(1)">›</button>
                        <button type="button" aria-label="Năm sau" (click)="shift(12)">»</button>
                    </div>
                    <div class="grid">
                        @for (w of weekdays; track w) {
                            <span class="wd">{{ w }}</span>
                        }
                        @for (c of cells(); track c.iso) {
                            <button
                                type="button"
                                class="day"
                                [class.other]="!c.inMonth"
                                [class.today]="c.today"
                                [class.selected]="c.selected"
                                (click)="pick(c.iso)"
                            >{{ c.day }}</button>
                        }
                    </div>
                    <div class="foot">
                        <button type="button" (click)="pickToday()">Hôm nay</button>
                        <button type="button" (click)="clear()">Xóa</button>
                    </div>
                </div>
            }
        </div>
    `,
    styles: [
        `
        :host { display: block; }
        :host(.inline) { display: inline-block; }
        .box { position: relative; width: 100%; }
        input {
            width: 100%; box-sizing: border-box; padding: 9px 36px 9px 10px;
            border: 1px solid #c8d0dc; border-radius: 6px; background: #fff; color: #1d2939;
            font-size: 14px; font-family: inherit;
        }
        .compact input { padding: 6px 30px 6px 8px; font-size: 13px; border-radius: 4px; border-color: #ccc; }
        input:focus { outline: none; border-color: #1f3a68; }
        input:disabled { background: #f2f4f7; color: #667085; cursor: not-allowed; }
        .invalid input { border-color: #d92d20; background: #fffbfa; }
        .cal-btn {
            position: absolute; top: 50%; right: 6px; transform: translateY(-50%);
            width: 26px; height: 26px; padding: 0; border: none; border-radius: 4px;
            background: transparent; color: #667085; cursor: pointer;
            display: flex; align-items: center; justify-content: center;
        }
        .cal-btn:hover:not(:disabled) { background: #eef4ff; color: #1f3a68; }
        .cal-btn:disabled { cursor: not-allowed; opacity: 0.5; }
        .popup {
            position: fixed; z-index: 3000; width: 268px; padding: 10px; box-sizing: border-box;
            background: #fff; color: #1d2939; border: 1px solid #d0d5dd; border-radius: 8px;
            box-shadow: 0 10px 28px rgba(16, 24, 40, 0.18);
        }
        .head { display: flex; align-items: center; gap: 2px; margin-bottom: 6px; }
        .head .title { flex: 1; text-align: center; font-weight: 600; font-size: 14px; }
        .head button, .foot button {
            border: none; background: transparent; color: #1f3a68; cursor: pointer;
            border-radius: 4px; padding: 4px 8px; font-size: 14px; font-family: inherit;
        }
        .head button:hover, .foot button:hover { background: #eef4ff; }
        .grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; }
        .wd { text-align: center; font-size: 12px; color: #667085; padding: 4px 0; font-weight: 600; }
        .day {
            height: 32px; border: none; border-radius: 6px; background: transparent;
            color: #1d2939; font-size: 13px; cursor: pointer; font-family: inherit;
        }
        .day:hover { background: #eef4ff; }
        .day.other { color: #98a2b3; }
        .day.today { box-shadow: inset 0 0 0 1px #1f3a68; }
        .day.selected { background: #1f3a68; color: #fff; }
        .foot { display: flex; justify-content: space-between; margin-top: 6px; }
        `,
    ],
})
export class DateInput implements ControlValueAccessor, OnDestroy {
    @Input() inputId = '';
    @Input() placeholder = 'dd/MM/yyyy';
    /** Kiểu gọn cho ô nằm trong bảng. */
    @Input({ transform: booleanAttribute }) compact = false;
    /** Hiển thị dạng khối nội tuyến thay vì chiếm hết chiều ngang. */
    @Input({ transform: booleanAttribute })
    @HostBinding('class.inline')
    inline = false;

    readonly weekdays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

    text = signal('');
    invalid = signal(false);
    disabled = signal(false);
    open = signal(false);
    pos = signal<PopupPos>({ top: 0, bottom: null, left: 0, width: 268, maxHeight: 340 });

    private value = signal('');           // yyyy-MM-dd hiện tại ('' nếu trống/sai)
    viewYear = signal(new Date().getFullYear());
    viewMonth = signal(new Date().getMonth());   // 0..11

    private host = inject<ElementRef<HTMLElement>>(ElementRef);
    private onChange: (v: string) => void = () => { };
    private onTouched: () => void = () => { };
    private scrollHandler = () => this.close();

    cells = computed<DayCell[]>(() => {
        const y = this.viewYear();
        const m = this.viewMonth();
        const selected = this.value();
        const now = new Date();
        const todayIso = toIso(now.getFullYear(), now.getMonth() + 1, now.getDate());
        const first = new Date(y, m, 1);
        const offset = (first.getDay() + 6) % 7;          // tuần bắt đầu từ Thứ Hai
        const result: DayCell[] = [];
        for (let i = 0; i < 42; i++) {
            const d = new Date(y, m, 1 - offset + i);
            const iso = toIso(d.getFullYear(), d.getMonth() + 1, d.getDate());
            result.push({
                iso,
                day: d.getDate(),
                inMonth: d.getMonth() === m,
                today: iso === todayIso,
                selected: iso === selected,
            });
        }
        return result;
    });

    // ---------- ControlValueAccessor ----------

    writeValue(v: string | null): void {
        const display = isoToDisplay(v);
        this.text.set(display);
        this.value.set(display ? parseDisplay(display) : '');
        this.invalid.set(false);
    }

    registerOnChange(fn: (v: string) => void): void {
        this.onChange = fn;
    }

    registerOnTouched(fn: () => void): void {
        this.onTouched = fn;
    }

    setDisabledState(isDisabled: boolean): void {
        this.disabled.set(isDisabled);
        if (isDisabled) this.close();
    }

    // ---------- Gõ trực tiếp ----------

    onInput(event: Event) {
        const el = event.target as HTMLInputElement;
        const formatted = this.format(el.value);
        if (el.value !== formatted) el.value = formatted;
        this.text.set(formatted);
        this.invalid.set(false);
        this.commit(formatted.length === 10 ? parseDisplay(formatted) : '');
    }

    /** Dán "2026-11-28" (dạng ISO) thì tự đổi sang dd/MM/yyyy. */
    onPaste(event: ClipboardEvent) {
        const raw = event.clipboardData?.getData('text')?.trim() ?? '';
        const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
        if (!iso) return;
        event.preventDefault();
        const formatted = `${iso[3]}/${iso[2]}/${iso[1]}`;
        this.text.set(formatted);
        const parsed = parseDisplay(formatted);
        this.invalid.set(!parsed);
        this.commit(parsed);
    }

    onBlur() {
        const t = this.text();
        this.invalid.set(t.length > 0 && (t.length < 10 || !parseDisplay(t)));
        this.onTouched();
    }

    /** Chỉ giữ chữ số, tự chèn dấu "/" sau ngày và tháng. */
    private format(raw: string): string {
        const d = raw.replace(/\D/g, '').slice(0, 8);
        if (d.length <= 2) return d;
        if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
        return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
    }

    private commit(iso: string) {
        if (iso === this.value()) return;
        this.value.set(iso);
        this.onChange(iso);
    }

    // ---------- Lịch ----------

    toggleCalendar() {
        if (this.open()) {
            this.close();
            return;
        }
        const current = this.value();
        const base = current ? new Date(current + 'T00:00:00') : new Date();
        this.viewYear.set(base.getFullYear());
        this.viewMonth.set(base.getMonth());
        this.pos.set(popupPosition(this.host.nativeElement, 340, 268));
        this.open.set(true);
        // Cuộn bất kỳ phần tử nào (kể cả bên trong hộp thoại) thì đóng lịch cho khỏi lệch vị trí
        document.addEventListener('scroll', this.scrollHandler, true);
    }

    close() {
        if (!this.open()) return;
        this.open.set(false);
        document.removeEventListener('scroll', this.scrollHandler, true);
    }

    shift(months: number) {
        const d = new Date(this.viewYear(), this.viewMonth() + months, 1);
        this.viewYear.set(d.getFullYear());
        this.viewMonth.set(d.getMonth());
    }

    pick(iso: string) {
        this.text.set(isoToDisplay(iso));
        this.invalid.set(false);
        this.commit(iso);
        this.onTouched();
        this.close();
    }

    pickToday() {
        const n = new Date();
        this.pick(toIso(n.getFullYear(), n.getMonth() + 1, n.getDate()));
    }

    clear() {
        this.text.set('');
        this.invalid.set(false);
        this.commit('');
        this.onTouched();
        this.close();
    }

    @HostListener('document:mousedown', ['$event'])
    onDocumentMouseDown(event: MouseEvent) {
        if (this.open() && !this.host.nativeElement.contains(event.target as Node)) this.close();
    }

    @HostListener('document:keydown.escape')
    onEscape() {
        this.close();
    }

    @HostListener('window:resize')
    onResize() {
        this.close();
    }

    ngOnDestroy() {
        document.removeEventListener('scroll', this.scrollHandler, true);
    }
}
