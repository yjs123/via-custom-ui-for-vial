import { WebUsbComInterface } from "../../webUsbComInterface";

class WebRawHID implements WebUsbComInterface {
  private receiveCallback: ((msg: HIDInputReportEvent) => void) | null = null;
  private closeCallback: () => void = () => {};

  private port: HIDDevice | null = null;
  private reportId: number = 0;
  private reportLength: number = 0;

  get connected() {
    return this.port?.opened ?? false;
  }

  private async getSortedDevices() {
    const devices = (await navigator.hid.getDevices()).filter((device) =>
      device.collections.some(
        (collection) => collection.usagePage === 0xff60 && collection.usage === 0x61,
      ),
    );
    const sortKey = (device: HIDDevice) =>
      [
        device.vendorId,
        device.productId,
        device.productName,
        (device as HIDDevice & { serialNumber?: string }).serialNumber ?? "",
      ].join("\u0000");
    return devices.sort((left, right) => {
      return sortKey(left).localeCompare(sortKey(right));
    });
  }

  constructor() {
    navigator.hid.addEventListener("disconnect", this.closeCallback.bind(this));
  }

  setReceiveCallback(recvHandler: ((msg: Uint8Array) => void) | null) {
    if (this.receiveCallback) this.port?.removeEventListener("inputreport", this.receiveCallback);
    this.receiveCallback = (e: HIDInputReportEvent) => {
      const { buffer, byteOffset, byteLength } = e.data;
      recvHandler?.(new Uint8Array(buffer, byteOffset, byteLength));
    };
    this.port?.addEventListener("inputreport", this.receiveCallback);
    console.log(this.port);
  }

  
  setCloseCallback(handler: () => void | null) {
    navigator.hid.removeEventListener("disconnect", this.closeCallback.bind(this));
    this.closeCallback = handler;
    navigator.hid.addEventListener("disconnect", this.closeCallback.bind(this));
  }

  async getDeviceList(): Promise<
    {
      name: string;
      vid: number;
      pid: number;
      opened: boolean;
      usage: number[];
      usagePage: number[];
    }[]
  > {
    const devices = await this.getSortedDevices();
    return devices.map((d) => {
          const isFF60 = d.collections.some(
            (c) => c.usagePage === 0xFF60
          );
      return {
          name:
      d.productName ||
      (isFF60
        ? `FAL BLE VIAL`
        : `HID ${d.vendorId.toString(16)}:${d.productId.toString(16)}`),
        vid: d.vendorId,
        pid: d.productId,
        opened: d.opened,
        usage: d.collections.map((c) => c.usage ?? 0),
        usagePage: d.collections.map((c) => c.usagePage ?? 0),
      };
    });
  }

  async open(deviceIndex: number, onConnect: () => void | null, param: HIDDeviceFilter[]) {
    const devices = await this.getSortedDevices();
    this.port =
      devices[deviceIndex] ??
      (
        await navigator.hid.requestDevice({
          filters: param,
        })
      )[0];

    if (!this.port) {
      return Promise.reject(new Error("No HID device found"));
    }

    try {
      await this.port.open();
    } catch (e) {
      await this.port?.close();
      return Promise.reject(e);
    }

    const vialCollection = this.port.collections.find(
      (collection) => collection.usagePage === 0xff60 && collection.usage === 0x61,
    );
    const outputReport = vialCollection?.outputReports?.[0];
    this.reportId = outputReport?.reportId ?? 0;
    this.reportLength = outputReport
      ? Math.ceil(
          (outputReport.items ?? []).reduce(
            (totalBits, item) =>
              totalBits + (item.reportSize ?? 0) * (item.reportCount ?? 0),
            0,
          ) / 8,
        )
      : 0;
    console.log(`Report Id: ${this.reportId}, output length: ${this.reportLength}`);

    if (onConnect) {
      onConnect();
    }

    // this.readLoop();

    console.log("open Raw HID port");
  }

  getName() {
    return this.port?.productName ?? "FAL BLE";
  }

  async writeString(msg: string) {
    const encoder = new TextEncoder();
    this.port?.sendReport(this.reportId, encoder.encode(msg));
  }

  async write(msg: Uint8Array) {
    const report = new Uint8Array(Math.max(msg.byteLength, this.reportLength));
    report.set(msg);
    console.log(
      `send: ${Array.from(msg)
        .map((v) => v.toString(16))
        .join(" ")}`,
    );
    try {
      await this.port?.sendReport(this.reportId, report);
    } catch (e) {
      console.error(e);
      throw e;
    }
  }

  async close() {
    if (this.closeCallback) {
      this.closeCallback();
    }

    if (this.port) {
      try {
        this.port.removeEventListener("inputreport", this.receiveCallback!);
        await this.port.close();
        this.port = null;
      } catch (e) {
        console.error(e);
      }
    }

    console.log("Raw HID port closed");
  }
}

export { WebRawHID };
