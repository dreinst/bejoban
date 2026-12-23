/*
 * Barrel lama dari project base, dipakai kode yang sudah ada (`from "@/components/ui"`).
 * Kode baru: impor langsung dari file komponen shadcn, misalnya `from "@/components/ui/button"`.
 *
 * Catatan tabel: di barrel ini `TableHead` = <thead> dan `TableHeaderCell` = <th> (penamaan lama).
 * Di `./table` penamaannya mengikuti shadcn: `TableHeader` = <thead>, `TableHead` = <th>.
 */
export { Button, buttonVariants, type ButtonProps } from "./button";
export { Input, type InputProps } from "./input";
export {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardAction,
  CardContent,
  CardFooter,
} from "./card";
export { Badge, badgeVariants, type BadgeProps, type NadaBadge } from "./badge";
export {
  Table,
  TableHeader as TableHead,
  TableBody,
  TableRow,
  TableHead as TableHeaderCell,
  TableCell,
} from "./table";
