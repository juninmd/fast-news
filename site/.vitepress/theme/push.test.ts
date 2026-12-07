import { describe, expect, it } from "vitest";
import { urlBase64ToUint8Array } from "./push";

describe("urlBase64ToUint8Array", () => {
	it("decodes unpadded base64url VAPID keys", () => {
		expect(Array.from(urlBase64ToUint8Array("_-8"))).toEqual([255, 239]);
	});
});
