"use client";

import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { type BankingRow, textField } from "./banking-queries";

export function CreateBankingAccountDialog({
  open,
  busy,
  onOpenChange,
  onSubmit,
}: Readonly<{
  open: boolean;
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}>) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={onSubmit}>
          <DialogHeader>
            <DialogTitle>Thêm tài khoản tiền</DialogTitle>
            <DialogDescription>
              Khai báo tài khoản ngân hàng hoặc quỹ tiền mặt thuộc organization hiện tại.
            </DialogDescription>
          </DialogHeader>
          <FieldGroup className="py-4">
            <Field>
              <FieldLabel htmlFor="bank-account-code">Mã tài khoản tiền</FieldLabel>
              <Input id="bank-account-code" name="code" placeholder="VCB-VND" required />
            </Field>
            <Field>
              <FieldLabel htmlFor="bank-account-name">Tên tài khoản</FieldLabel>
              <Input id="bank-account-name" name="displayName" required />
            </Field>
            <Field>
              <FieldLabel htmlFor="bank-account-type">Loại tài khoản</FieldLabel>
              <Select name="kind" defaultValue="bank">
                <SelectTrigger id="bank-account-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="bank">Ngân hàng</SelectItem>
                    <SelectItem value="cash">Tiền mặt</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <FieldGroup className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="bank-code">Mã ngân hàng</FieldLabel>
                <Input id="bank-code" name="bankCode" placeholder="VCB" />
              </Field>
              <Field>
                <FieldLabel htmlFor="bank-account-number">Số tài khoản</FieldLabel>
                <Input id="bank-account-number" name="accountIdentity" autoComplete="off" />
              </Field>
            </FieldGroup>
            <FieldGroup className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="bank-currency">Tiền tệ</FieldLabel>
                <Input id="bank-currency" name="currency" defaultValue="VND" required />
              </Field>
              <Field>
                <FieldLabel htmlFor="bank-ledger-account">ID tài khoản sổ cái</FieldLabel>
                <Input id="bank-ledger-account" name="ledgerAccountCode" required />
              </Field>
            </FieldGroup>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Hủy
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? <Spinner /> : null}Tạo tài khoản
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ImportStatementCsvDialog({
  open,
  accounts,
  busy,
  onOpenChange,
  onSubmit,
}: Readonly<{
  open: boolean;
  accounts: readonly BankingRow[];
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}>) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={onSubmit}>
          <DialogHeader>
            <DialogTitle>Import sao kê CSV</DialogTitle>
            <DialogDescription>
              File gốc được fingerprint để re-import không tạo giao dịch trùng.
            </DialogDescription>
          </DialogHeader>
          <FieldGroup className="py-4">
            <Field>
              <FieldLabel htmlFor="import-bank-account">Tài khoản nhận sao kê</FieldLabel>
              <Select name="financialAccountId" required>
                <SelectTrigger id="import-bank-account">
                  <SelectValue placeholder="Chọn tài khoản" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {accounts.map((account) => (
                      <SelectItem key={textField(account, "id")} value={textField(account, "id")}>
                        {textField(account, "displayName", "name") || textField(account, "id")}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="import-adapter">Định dạng CSV</FieldLabel>
              <Input id="import-adapter" value="generic-csv v1" readOnly />
            </Field>
            <Field>
              <FieldLabel htmlFor="import-csv-file">File sao kê CSV</FieldLabel>
              <Input id="import-csv-file" name="file" type="file" accept=".csv,text/csv" required />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Hủy
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? <Spinner /> : null}Import giao dịch
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
