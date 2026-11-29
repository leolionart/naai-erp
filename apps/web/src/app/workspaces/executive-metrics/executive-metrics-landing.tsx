import Link from "next/link";
import { ArrowRight, Info } from "lucide-react";
import { ModulePage } from "@/components/layout/module-page";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { pages } from "./executive-metric-pages";

export function ExecutiveMetricsLanding() {
  return (
    <ModulePage
      title="Chỉ số điều hành"
      description="Một nơi kiểm tra vốn bị tiêu hao, sức khỏe tiền mặt, profitability và ROI; mỗi nhóm có route và source riêng."
    >
      <div className="flex flex-col gap-6">
        <Alert>
          <Info />
          <AlertTitle>Số liệu quản trị dồn tích</AlertTitle>
          <AlertDescription>
            Tự động tổng hợp dữ liệu vốn, thanh khoản, biên lợi nhuận và hiệu quả sử dụng vốn theo
            kỳ.
          </AlertDescription>
        </Alert>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {pages.map((page) => (
            <Card className="flex flex-col justify-between h-full" key={page.kind}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-lg font-semibold">{page.title}</CardTitle>
                  <Badge variant="outline" className="shrink-0">
                    {page.badge}
                  </Badge>
                </div>
                <CardDescription className="line-clamp-2 mt-1.5">
                  {page.description}
                </CardDescription>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground pt-0">
                Theo dõi chi tiết số liệu dồn tích & nguồn chứng từ
              </CardContent>
              <CardFooter className="pt-0">
                <Button asChild variant="outline" className="w-full">
                  <Link href={`/reports/executive-metrics/${page.kind}`}>
                    Mở phân tích <ArrowRight data-icon="inline-end" />
                  </Link>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      </div>
    </ModulePage>
  );
}
