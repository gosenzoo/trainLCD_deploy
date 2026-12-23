import os from 'node:os';

// 開発サーバー（npm run dev）に localhost 以外のアドレスで接続できるようにする（7.80節）。
// ここに挙げるのは、ブラウザのアドレス欄に入れる「このPCのアドレス」（接続してくる端末のアドレスではない）

// プライベートIPの範囲。このPCのIPが変わっても設定を書き換えずに済む。
// すべてのアドレス（*.*.*.*）は a.b.c.d の形のドメイン名にも一致してしまうため指定しない
const privateIpPatterns = [
    '192.168.*.*',
    '10.*.*.*',
    // 172.16.*.* 〜 172.31.*.*
    ...Array.from({ length: 16 }, (_, i) => `172.${16 + i}.*.*`),
];

// このPCが今持っている IPv4 アドレス（自分自身を指すものは除く）とPC名。
// プライベートIPの範囲に入らないアドレス（VPN など）でも接続できるようにする。起動時に調べる
const ownAddresses = Object.values(os.networkInterfaces())
    .flat()
    .filter((net) => net && net.family === 'IPv4' && !net.internal)
    .map((net) => net.address);
const ownHostName = os.hostname().toLowerCase();

/** @type {import('next').NextConfig} */
const nextConfig = {
    // Google Maps の APIキー（7.51節）。NEXT_PUBLIC_ で始まらない変数はブラウザ側に渡らないため、ここで渡す。
    // ビルド時に埋め込まれるので、値を変えたら再ビルド（開発サーバーなら再起動）が必要
    env: {
        GOOGLE_MAPS_API_KEY: process.env.GOOGLE_MAPS_API_KEY ?? '',
    },
    // 開発サーバーの内部通信を許可する接続元（7.80節）。本番（npm run start）では使われない
    allowedDevOrigins: [...new Set([...privateIpPatterns, ...ownAddresses, ownHostName])],
};

export default nextConfig;
