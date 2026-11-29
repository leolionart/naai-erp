"use client";

import { Pencil, Plus, RefreshCw } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMinorVnd } from "@/lib/format/money";
import {
  type Party,
  type Project,
  type ServicePlan,
  type Subscription,
  actionLabel,
  actionsFor,
  intervalOptions,
  labelFor,
  statusOptions,
} from "./subscription-presentation";

export function SubscriptionListCard({
  subscriptions,
  parties,
  plans,
  projects,
  partyNames,
  planNames,
  projectNames,
  status,
  customerId,
  planId,
  projectId,
  loading,
  error,
  onFilterChange,
  onRefresh,
  onCreateSubscription,
  onEditSubscription,
  onSelectLifecycleAction,
  onPreviewSchedule,
}: Readonly<{
  subscriptions: readonly Subscription[];
  parties: readonly Party[];
  plans: readonly ServicePlan[];
  projects: readonly Project[];
  partyNames: ReadonlyMap<string, string>;
  planNames: ReadonlyMap<string, string>;
  projectNames: ReadonlyMap<string, string>;
  status: string;
  customerId: string;
  planId: string;
  projectId: string;
  loading: boolean;
  error: string;
  onFilterChange(name: string, selected: string): void;
  onRefresh(): void;
  onCreateSubscription(): void;
  onEditSubscription(subscription: Subscription): void;
  onSelectLifecycleAction(selection: { subscription: Subscription; action: string }): void;
  onPreviewSchedule(subscription: Subscription): void;
}>) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Danh sách dịch vụ khách hàng</CardTitle>
        <CardDescription>
          Lọc theo dữ liệu chuẩn của khách hàng, gói dịch vụ và dự án/hợp đồng.
        </CardDescription>
        <CardAction className="flex flex-wrap gap-2">
          <Button size="sm" onClick={onCreateSubscription}>
            <Plus data-icon="inline-start" /> Thêm subscription
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <Select value={status} onValueChange={(next) => onFilterChange("status", next)}>
            <SelectTrigger aria-label="Lọc trạng thái">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {statusOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <Select value={customerId} onValueChange={(next) => onFilterChange("customerId", next)}>
            <SelectTrigger aria-label="Lọc khách hàng">
              <SelectValue placeholder="Tất cả khách hàng" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="all">Tất cả khách hàng</SelectItem>
                {parties.map((party) => (
                  <SelectItem key={party.id} value={party.id}>
                    {party.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <Select value={planId} onValueChange={(next) => onFilterChange("servicePlanId", next)}>
            <SelectTrigger aria-label="Lọc gói dịch vụ">
              <SelectValue placeholder="Tất cả gói dịch vụ" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="all">Tất cả gói dịch vụ</SelectItem>
                {plans.map((plan) => (
                  <SelectItem key={plan.id} value={plan.id}>
                    {plan.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <Select value={projectId} onValueChange={(next) => onFilterChange("projectId", next)}>
            <SelectTrigger aria-label="Lọc dự án">
              <SelectValue placeholder="Tất cả dự án" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="all">Tất cả dự án</SelectItem>
                {projects
                  .filter(
                    (project) => customerId === "all" || project.customerPartyId === customerId,
                  )
                  .map((project) => (
                    <SelectItem key={project.id} value={project.id}>
                      {project.name}
                    </SelectItem>
                  ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={onRefresh}>
            <RefreshCw data-icon="inline-start" /> Làm mới
          </Button>
        </div>

        {error ? (
          <Alert variant="destructive">
            <AlertTitle>Không thể tải dữ liệu</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        {loading ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
        ) : subscriptions.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>Chưa có dịch vụ định kỳ</EmptyTitle>
              <EmptyDescription>
                Thêm subscription đầu tiên hoặc đổi bộ lọc để xem dữ liệu lịch sử.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Khách hàng</TableHead>
                  <TableHead>Dịch vụ</TableHead>
                  <TableHead>Dự án</TableHead>
                  <TableHead>Giá trị kỳ</TableHead>
                  <TableHead>Chu kỳ</TableHead>
                  <TableHead>Kỳ kế tiếp</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {subscriptions.map((subscription) => (
                  <TableRow key={subscription.id}>
                    <TableCell className="font-medium">
                      {partyNames.get(subscription.customerPartyId) ?? subscription.customerPartyId}
                    </TableCell>
                    <TableCell>
                      {planNames.get(subscription.servicePlanId) ?? subscription.servicePlanId}
                    </TableCell>
                    <TableCell>
                      {subscription.projectId
                        ? (projectNames.get(subscription.projectId) ?? subscription.projectId)
                        : "Không gắn dự án"}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatMinorVnd(
                        BigInt(subscription.unitPriceMinor) * BigInt(subscription.quantity),
                      )}
                    </TableCell>
                    <TableCell>
                      Mỗi{" "}
                      {subscription.intervalCount !== "1" ? `${subscription.intervalCount} ` : ""}
                      {labelFor(intervalOptions, subscription.billingInterval).toLocaleLowerCase(
                        "vi",
                      )}
                    </TableCell>
                    <TableCell>
                      {["active", "draft"].includes(subscription.status) ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onPreviewSchedule(subscription)}
                        >
                          Xem lịch
                        </Button>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={subscription.status === "active" ? "secondary" : "outline"}>
                        {labelFor(statusOptions, subscription.status)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => onEditSubscription(subscription)}
                        >
                          <Pencil data-icon="inline-start" /> Sửa
                        </Button>
                        {actionsFor(subscription).map((action) => (
                          <Button
                            key={action}
                            variant="outline"
                            size="sm"
                            onClick={() => onSelectLifecycleAction({ subscription, action })}
                          >
                            {actionLabel(action)}
                          </Button>
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
