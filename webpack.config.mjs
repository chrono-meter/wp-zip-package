import path from 'node:path'
import webpack from 'webpack'


export default {
    mode: 'production',
    target: 'node20',
    entry: './src/index.mjs',
    experiments: {
        outputModule: true,
    },
    output: {
        path: path.resolve('dist'),
        filename: 'index.mjs',
        module: true,
        chunkFormat: 'module',
        clean: true,
    },
    plugins: [
        new webpack.BannerPlugin({
            banner: '#!/usr/bin/env node',
            raw: true,
        }),
    ],
}