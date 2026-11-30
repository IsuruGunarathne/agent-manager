/**
 * Copyright (c) 2026, WSO2 LLC. (https://www.wso2.com).
 *
 * WSO2 LLC. licenses this file to you under the Apache License,
 * Version 2.0 (the "License"); you may not use this file except
 * in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing,
 * software distributed under the License is distributed on an
 * "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY
 * KIND, either express or implied.  See the License for the
 * specific language governing permissions and limitations
 * under the License.
 */

import { fireEvent, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const hoisted = vi.hoisted(() => ({
  providers: [] as unknown[],
  remove: vi.fn(),
}));

vi.mock("@agent-management-platform/api-client", () => ({
  ConsoleAction: {},
  useTrack: () => ({ track: vi.fn() }),
  useListLLMProviders: () => ({
    data: { providers: hoisted.providers },
    isLoading: false,
    error: null,
  }),
  useDeleteLLMProvider: () => ({ mutate: hoisted.remove }),
  useListLLMProviderTemplates: () => ({ data: { templates: [] } }),
}));

import { makeProvider, renderWithProviders } from "../__test__/renderWithProviders";
import { LLMProviderTable } from "./LLMProviderTable";

const renderTable = () =>
  renderWithProviders(<LLMProviderTable />, {
    path: "/org/acme/llm-providers",
    route: "/org/:orgId/llm-providers",
  });

beforeEach(() => {
  vi.clearAllMocks();
  hoisted.providers = [
    makeProvider({ uuid: "p-cp", name: "Own Provider", origin: "control_plane" }),
    makeProvider({
      uuid: "p-gw",
      name: "Edge Provider",
      origin: "gateway",
      sourceGatewayName: "edge-1",
      gateways: ["gw-edge-1"],
    }),
  ];
});

describe("LLMProviderTable", () => {
  it("shows the Discovered chip for a provider created on a gateway", () => {
    renderTable();
    expect(screen.getAllByText("Discovered")).toHaveLength(1);
    const row = screen.getByText("Edge Provider").closest("tr") as HTMLElement;
    expect(row).toHaveTextContent("Discovered");
    expect(screen.getByText("Own Provider").closest("tr")).not.toHaveTextContent("Discovered");
  });

  it("disables Delete for a discovered provider only", () => {
    renderTable();
    const ownRow = screen.getByText("Own Provider").closest("tr") as HTMLElement;
    fireEvent.mouseEnter(ownRow);
    expect(screen.getByRole("button", { name: "Delete" })).toBeEnabled();
    fireEvent.mouseLeave(ownRow);

    fireEvent.mouseEnter(screen.getByText("Edge Provider").closest("tr") as HTMLElement);
    expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
  });

  it("keeps Delete disabled for a discovered provider whose gateways are not known", () => {
    hoisted.providers = [
      makeProvider({ uuid: "p-gw", name: "Edge Provider", origin: "gateway", gateways: undefined }),
    ];
    renderTable();
    fireEvent.mouseEnter(screen.getByText("Edge Provider").closest("tr") as HTMLElement);
    expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
  });

  it("deletes a discovered provider no gateway runs, from Agent Manager only", () => {
    hoisted.providers = [
      makeProvider({ uuid: "p-gw", name: "Edge Provider", origin: "gateway", gateways: [] }),
    ];
    renderTable();
    fireEvent.mouseEnter(screen.getByText("Edge Provider").closest("tr") as HTMLElement);
    const remove = screen.getByRole("button", { name: "Delete" });
    expect(remove).toBeEnabled();

    fireEvent.click(remove);
    expect(
      screen.getByText(/It is removed from Agent Manager only; the gateway is not changed\./),
    ).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete" }));
    expect(hoisted.remove).toHaveBeenCalledWith({ orgName: "acme", providerId: "p-gw" });
  });
});
