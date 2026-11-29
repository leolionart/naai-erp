import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createApiClient,
  DEFAULT_API_CONNECTION,
  loadApiToken,
  loadConnectionSettings,
  statementSessionApi,
  type ApiConnectionSettingsV1,
  type ReviewStatementExceptionRequest,
  type ReviewStatementSessionRequest,
  type StatementExceptionContract,
  type StatementSessionDetailContract,
} from "@/lib/api";

export type ReviewAction = "approve" | "resolve" | "reject";

export function useStatementSession(sessionId: string) {
  const [connection, setConnection] = useState<ApiConnectionSettingsV1>(DEFAULT_API_CONNECTION);
  const [token, setToken] = useState("");
  const [detail, setDetail] = useState<StatementSessionDetailContract>();
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("Tải control detail để kiểm tra blockers.");
  const [review, setReview] = useState<{
    exception: StatementExceptionContract;
    action: ReviewAction;
  }>();
  const [reason, setReason] = useState("");
  const [resolutionReference, setResolutionReference] = useState("");
  const [closeDialog, setCloseDialog] = useState(false);
  const [reviewDialog, setReviewDialog] = useState(false);

  useEffect(() => {
    setConnection(loadConnectionSettings(window.localStorage));
    setToken(loadApiToken(window.sessionStorage));
  }, []);
  const client = useMemo(
    () => createApiClient({ connection: () => connection, token: () => token }),
    [connection, token],
  );
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const payload = await client.data<StatementSessionDetailContract>(
        statementSessionApi.detail(sessionId),
      );
      setDetail(payload);
      setNotice("Đã tải control detail từ API.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Không thể tải control detail.");
    } finally {
      setLoading(false);
    }
  }, [client, sessionId]);
  useEffect(() => void load(), [load]);

  async function reviewException() {
    if (!review || !reason.trim()) return;
    setLoading(true);
    try {
      const body: ReviewStatementExceptionRequest = {
        schemaVersion: 1,
        expectedResourceVersion: detail?.session.resourceVersion ?? "",
        reason: reason.trim(),
        ...(review.action === "resolve" ? { resolutionReference: resolutionReference.trim() } : {}),
      };
      await client.data(
        statementSessionApi.reviewException(sessionId, review.exception.id, review.action),
        { method: "POST", body },
      );
      setReview(undefined);
      setReason("");
      setResolutionReference("");
      await load();
      setNotice(`Đã ${review.action} exception có audit reason.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Không thể review exception.");
    } finally {
      setLoading(false);
    }
  }

  async function closeSession() {
    if (!detail || !reason.trim() || !detail.control.closable) return;
    setLoading(true);
    try {
      await client.data(statementSessionApi.close(sessionId), {
        method: "POST",
        body: {
          schemaVersion: 1,
          expectedResourceVersion: detail.session.resourceVersion,
          reason: reason.trim(),
        },
      });
      setCloseDialog(false);
      setReason("");
      await load();
      setNotice("Đã đóng kỳ sao kê sau khi control gates pass.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Không thể đóng kỳ sao kê.");
    } finally {
      setLoading(false);
    }
  }

  async function reviewSession() {
    if (!detail || !reason.trim()) return;
    const body: ReviewStatementSessionRequest = {
      schemaVersion: 1,
      expectedResourceVersion: detail.session.resourceVersion,
      reason: reason.trim(),
    };
    setLoading(true);
    try {
      await client.data(statementSessionApi.review(sessionId), { method: "POST", body });
      setReviewDialog(false);
      setReason("");
      await load();
      setNotice("Đã review session; close vẫn phụ thuộc control blockers.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Không thể review session.");
    } finally {
      setLoading(false);
    }
  }

  return {
    detail,
    loading,
    notice,
    review,
    setReview,
    reason,
    setReason,
    resolutionReference,
    setResolutionReference,
    closeDialog,
    setCloseDialog,
    reviewDialog,
    setReviewDialog,
    load,
    reviewException,
    closeSession,
    reviewSession,
  };
}
