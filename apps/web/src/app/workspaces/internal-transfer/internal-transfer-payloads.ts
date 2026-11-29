import type {
  InternalTransferContract,
  InternalTransferMutationResult,
  TransferCandidateListContract,
} from "@naai-erp/contracts";

export function internalTransferDetail(payload: InternalTransferContract) {
  return payload;
}

export function internalTransferCandidates(payload: TransferCandidateListContract) {
  return [...payload.items];
}

export function mutationTransfer(payload: InternalTransferMutationResult) {
  return payload.transfer;
}
