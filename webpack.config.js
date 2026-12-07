const path = require('path');
const { globSync } = require('glob');
const HtmlWebPackPlugin = require('html-webpack-plugin');
const CopyWebpackPlugin = require('copy-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');

const IS_DEV = process.env.NODE_ENV === 'dev';

/**
 * Static assets. Only `flare/` is loaded at runtime (the lens flare builds its
 * textures from paths); everything else is imported by modules, so copying the
 * whole `src/assets` tree shipped ~8 MiB of textures that belong to the
 * reference-only scenes (`PlanetEarth`, `SkyBox`) and are never fetched.
 */
const COPY_PATTERNS = [{ from: './src/assets/textures/flare', to: 'assets/textures/flare' }];

const config = {
  mode: IS_DEV ? 'development' : 'production',
  // Production ships no source maps: they tripled the deploy size (3.2 MiB for
  // the vendor bundle alone) and are not served to users. `npm run build:debug`
  // re-enables them.
  devtool: IS_DEV ? 'eval' : process.env.SOURCE_MAPS === 'true' ? 'source-map' : false,

  entry: {
    main: path.join(__dirname, 'src', 'ts', 'index.ts'),
  },
  resolve: {
    extensions: ['.ts', '.js'],
    alias: {
      three$: path.resolve(__dirname, 'node_modules/three/build/three.module.js'),
    },
  },
  output: {
    filename: 'js/[name].[contenthash].js',
    path: path.resolve(__dirname, 'dist'),
    clean: true,
  },
  module: {
    rules: [
      {
        test: /\.(ts|js)$/,
        exclude: /node_modules/,
        include: [path.resolve(__dirname, 'src')],
        loader: 'babel-loader',
        options: {
          presets: ['@babel/preset-env'],
          plugins: ['@babel/plugin-transform-class-properties'],
        },
      },
      {
        test: /\.scss$/,
        use: [
          MiniCssExtractPlugin.loader,
          'css-loader',
          {
            loader: 'sass-loader',
            options: {
              sassOptions: {
                silenceDeprecations: [
                  'import',
                  'global-builtin',
                  'color-functions',
                  'slash-div',
                  'if-function',
                ],
              },
            },
          },
        ],
      },
      {
        // Self-hosted Inter (@fontsource) and anything else font-like.
        test: /\.(woff2?|ttf|otf|eot)$/i,
        type: 'asset/resource',
        generator: { filename: 'assets/fonts/[name][ext]' },
      },
      {
        test: /\.(gif|png|jpe?g|svg)$/i,
        type: 'asset',
        parser: {
          dataUrlCondition: { maxSize: 8192 },
        },
        generator: {
          filename: 'assets/textures/[name][ext]',
        },
      },
      {
        test: /\.(glsl|frag|vert)$/,
        include: [path.join(__dirname, 'src', 'ts', 'shaders')],
        exclude: /node_modules/,
        use: [
          'raw-loader',
          {
            loader: 'glslify-loader',
            options: {
              transform: [['glslify-hex', { 'option-1': true, 'option-2': 42 }]],
            },
          },
        ],
      },
    ],
  },
  plugins: [
    new CopyWebpackPlugin({ patterns: COPY_PATTERNS }),
    new MiniCssExtractPlugin({
      filename: IS_DEV ? 'css/[name].css' : 'css/[name].[contenthash].css',
      chunkFilename: 'css/[id].css',
    }),
  ],
  devServer: {
    host: '0.0.0.0',
    port: 8080,
    allowedHosts: 'all',
    // Assets are imported by modules; the flare textures are the only files
    // requested by path, and they are served from the source tree in dev.
    static: path.join(__dirname, 'src'),
    client: {
      overlay: { errors: true, warnings: false },
    },
  },
  performance: {
    // Three.js core is ~650 KiB minified on its own; the default 244 KiB hint can
    // never be met by a WebGL app that bundles it. Keep the check meaningful.
    maxAssetSize: 800 * 1024,
    maxEntrypointSize: 1200 * 1024,
    hints: 'warning',
  },
  optimization: {
    moduleIds: 'deterministic',
    runtimeChunk: 'single',
    splitChunks: {
      cacheGroups: {
        vendor: {
          test: /node_modules/,
          chunks: 'initial',
          name: 'vendor',
          priority: 10,
          enforce: true,
        },
      },
    },
    minimizer: ['...'],
  },
};

if (!IS_DEV) {
  const TerserPlugin = require('terser-webpack-plugin');
  const CssMinimizerPlugin = require('css-minimizer-webpack-plugin');

  config.optimization.minimizer = [
    new TerserPlugin(),
    new CssMinimizerPlugin({
      minimizerOptions: {
        preset: [
          'default',
          {
            // cssnano's svgo step chokes on the URL-encoded `data:image/svg+xml`
            // values that used to come from Bootstrap (dropped now, but the
            // plugin still reports "Non-whitespace before first tag" for any
            // escaped SVG in future CSS). Nothing in our own SCSS uses them.
            svgo: false,
          },
        ],
      },
    }),
  ];
}

const files = globSync('./src/templates/*.html');

files.forEach((file) => {
  config.plugins.push(
    new HtmlWebPackPlugin({
      filename: path.basename(file),
      template: file,
      favicon: path.resolve(__dirname, './src/assets/favicon.ico'),
      minify: !IS_DEV,
    })
  );
});

module.exports = config;
