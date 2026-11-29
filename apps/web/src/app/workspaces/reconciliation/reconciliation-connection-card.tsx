"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { ApiConnectionSettingsV1 } from "@/lib/api";

export function ConnectionCard({
  connection,
  token,
  onConnection,
  onToken,
}: Readonly<{
  connection: ApiConnectionSettingsV1;
  token: string;
  onConnection: (value: ApiConnectionSettingsV1) => void;
  onToken: (value: string) => void;
}>) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Kết nối API</CardTitle>
        <CardDescription>Dùng cùng organization và token với workspace ngân hàng.</CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup className="grid gap-4 md:grid-cols-3">
          <Field>
            <FieldLabel htmlFor="rec-api-url">API URL</FieldLabel>
            <Input
              id="rec-api-url"
              value={connection.baseUrl}
              onChange={(event) => onConnection({ ...connection, baseUrl: event.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="rec-org">Organization ID</FieldLabel>
            <Input
              id="rec-org"
              value={connection.organizationId}
              onChange={(event) =>
                onConnection({ ...connection, organizationId: event.target.value })
              }
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="rec-token">Access token</FieldLabel>
            <Input
              id="rec-token"
              type="password"
              value={token}
              onChange={(event) => onToken(event.target.value)}
            />
          </Field>
        </FieldGroup>
      </CardContent>
    </Card>
  );
}
