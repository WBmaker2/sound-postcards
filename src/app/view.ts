export interface View {
  el: HTMLElement;
  cleanup?: () => void;
}
