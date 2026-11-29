"use client";

import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverActiveAnchor,
  PopoverContent,
  PopoverDescription,
  PopoverFooter,
  PopoverHeader,
  PopoverTitle,
} from "@/components/ui/popover";
import type { PlanningKind } from "./planning-helpers";
import { SelectField } from "./planning-shared";

export function PlanningFilterPopover({
  kind,
  open,
  onOpenChange,
  searchParams,
  onApply,
}: Readonly<{
  kind: PlanningKind;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  searchParams: URLSearchParams;
  onApply: (form: FormData) => void;
}>) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverActiveAnchor open={Boolean(open)} />
      <PopoverContent
        align="end"
        sideOffset={8}
        className="max-h-[min(80vh,40rem)] w-[min(92vw,30rem)] overflow-y-auto"
      >
        <form action={onApply} className="flex h-full min-h-0 flex-col">
          <PopoverHeader>
            <PopoverTitle>Bộ lọc kế hoạch</PopoverTitle>
            <PopoverDescription>Bộ lọc được giữ trên URL để chia sẻ cùng team.</PopoverDescription>
          </PopoverHeader>
          <FieldGroup className="min-h-0 flex-1 overflow-y-auto py-4">
            {kind === "targets" ? (
              <SelectField
                name="periodKind"
                label="Period kind"
                values={["month", "quarter", "year"]}
                allowAll
              />
            ) : (
              <>
                <SelectField
                  name="scenario"
                  label="Scenario"
                  values={["base", "best", "worst", "custom"]}
                  allowAll
                />
                <SelectField
                  name="snapshotKind"
                  label="Snapshot kind"
                  values={["working", "month_end"]}
                  allowAll
                />
              </>
            )}
            <SelectField
              name="actualBasis"
              label="Actual basis"
              values={["recognized", "invoiced", "collected"]}
              allowAll
            />
            <SelectField
              name="state"
              label="State"
              values={["draft", "published", "superseded"]}
              allowAll
            />
            <Field>
              <FieldLabel htmlFor="filter-start">Starts on</FieldLabel>
              <Input
                id="filter-start"
                name="startsOn"
                type="date"
                defaultValue={searchParams.get("startsOn") ?? ""}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="filter-end">Ends on</FieldLabel>
              <Input
                id="filter-end"
                name="endsOn"
                type="date"
                defaultValue={searchParams.get("endsOn") ?? ""}
              />
            </Field>
          </FieldGroup>
          <PopoverFooter>
            <Button type="submit">Áp dụng</Button>
          </PopoverFooter>
        </form>
      </PopoverContent>
    </Popover>
  );
}
