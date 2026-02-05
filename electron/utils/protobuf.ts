export class ProtobufUtils {
    static encodeVarint(value: number): Uint8Array {
        const buf: number[] = [];
        let val = BigInt(value);

        while (val >= 128n) {
            buf.push(Number((val & 127n) | 128n));
            val >>= 7n;
        }
        buf.push(Number(val));
        return new Uint8Array(buf);
    }

    static readVarint(data: Uint8Array, offset: number): { value: bigint; nextOffset: number } {
        let result = 0n;
        let shift = 0n;
        let pos = offset;

        while (pos < data.length) {
            const byte = BigInt(data[pos]);
            result |= (byte & 127n) << shift;
            pos++;
            if ((byte & 128n) === 0n) {
                return { value: result, nextOffset: pos };
            }
            shift += 7n;
        }
        throw new Error('Incomplete varint data');
    }

    static skipField(data: Uint8Array, offset: number, wireType: number): number {
        switch (wireType) {
            case 0: return this.readVarint(data, offset).nextOffset;
            case 1: return offset + 8;
            case 2: {
                const { value: length, nextOffset } = this.readVarint(data, offset);
                return nextOffset + Number(length);
            }
            case 5: return offset + 4;
            default: throw new Error(`Unknown wire type: ${wireType}`);
        }
    }

    static removeField(data: Uint8Array, fieldNum: number): Uint8Array {
        const result: number[] = [];
        let offset = 0;

        while (offset < data.length) {
            const startOffset = offset;
            const { value: tag, nextOffset } = this.readVarint(data, offset);
            const wireType = Number(tag & 7n);
            const currentField = Number(tag >> 3n);

            if (currentField === fieldNum) {
                offset = this.skipField(data, nextOffset, wireType);
            } else {
                const endOffset = this.skipField(data, nextOffset, wireType);
                for (let i = startOffset; i < endOffset; i++) {
                    result.push(data[i]);
                }
                offset = endOffset;
            }
        }
        return new Uint8Array(result);
    }

    static createStringField(fieldNum: number, value: string): Uint8Array {
        const tag = (fieldNum << 3) | 2;
        const utf8Encode = new TextEncoder();
        const bytes = utf8Encode.encode(value);
        const tagBytes = this.encodeVarint(tag);
        const lenBytes = this.encodeVarint(bytes.length);

        const result = new Uint8Array(tagBytes.length + lenBytes.length + bytes.length);
        result.set(tagBytes, 0);
        result.set(lenBytes, tagBytes.length);
        result.set(bytes, tagBytes.length + lenBytes.length);
        return result;
    }

    static createTimestampField(fieldNum: number, seconds: number): Uint8Array {
        const innerTag = (1 << 3) | 0;
        const innerTagBytes = this.encodeVarint(innerTag);
        const secondsBytes = this.encodeVarint(seconds);

        const innerMsg = new Uint8Array(innerTagBytes.length + secondsBytes.length);
        innerMsg.set(innerTagBytes, 0);
        innerMsg.set(secondsBytes, innerTagBytes.length);

        const tag = (fieldNum << 3) | 2;
        const tagBytes = this.encodeVarint(tag);
        const lenBytes = this.encodeVarint(innerMsg.length);

        const result = new Uint8Array(tagBytes.length + lenBytes.length + innerMsg.length);
        result.set(tagBytes, 0);
        result.set(lenBytes, tagBytes.length);
        result.set(innerMsg, tagBytes.length + lenBytes.length);
        return result;
    }

    static getField(data: Uint8Array, fieldNum: number): Uint8Array | null {
        let offset = 0;
        while (offset < data.length) {
            const { value: tag, nextOffset } = this.readVarint(data, offset);
            const wireType = Number(tag & 7n);
            const currentField = Number(tag >> 3n);

            if (currentField === fieldNum) {
                if (wireType === 2) {
                    const { value: length, nextOffset: dataStart } = this.readVarint(data, nextOffset);
                    return data.slice(dataStart, dataStart + Number(length));
                }
                return null;
            }
            offset = this.skipField(data, nextOffset, wireType);
        }
        return null;
    }

    static readString(data: Uint8Array): string {
        const dec = new TextDecoder();
        return dec.decode(data);
    }

    static extractOAuthTokenInfo(data: Uint8Array): { accessToken: string; refreshToken: string } | null {
        const field6Data = this.getField(data, 6);
        if (!field6Data) return null;

        const accessTokenBytes = this.getField(field6Data, 1);
        const refreshTokenBytes = this.getField(field6Data, 3);

        if (accessTokenBytes && refreshTokenBytes) {
            return {
                accessToken: this.readString(accessTokenBytes),
                refreshToken: this.readString(refreshTokenBytes),
            };
        }
        return null;
    }

    static createOAuthTokenInfo(accessToken: string, refreshToken: string, expiry: number): Uint8Array {
        const f1 = this.createStringField(1, accessToken);
        const f2 = this.createStringField(2, 'Bearer');
        const f3 = this.createStringField(3, refreshToken);
        const f4 = this.createTimestampField(4, expiry);

        const combined = new Uint8Array(f1.length + f2.length + f3.length + f4.length);
        combined.set(f1, 0);
        combined.set(f2, f1.length);
        combined.set(f3, f1.length + f2.length);
        combined.set(f4, f1.length + f2.length + f3.length);

        const tag6 = (6 << 3) | 2;
        const tag6Bytes = this.encodeVarint(tag6);
        const lenBytes = this.encodeVarint(combined.length);

        const result = new Uint8Array(tag6Bytes.length + lenBytes.length + combined.length);
        result.set(tag6Bytes, 0);
        result.set(lenBytes, tag6Bytes.length);
        result.set(combined, tag6Bytes.length + lenBytes.length);
        return result;
    }
}
