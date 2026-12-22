FROM node:22-bookworm

WORKDIR /client

# Recent node images don't ship yarn by default; activate via corepack.
RUN corepack enable && corepack prepare yarn@1.22.22 --activate

COPY package.json /client
COPY yarn.lock /client

# `yarn cache clean` after install drops ~2.2 GB of downloaded tarballs
# that would otherwise live forever in this layer.
# Long network timeout: the small test droplet times out fetching big
# tarballs (@mui/icons-material) at yarn's 30s default.
RUN yarn install --frozen-lockfile --network-timeout 600000 && yarn cache clean

COPY . /client

# #978: course content kept outside this repository, when it is checked out
# into training-content/ (public/training/README.md). A checkout that can't be
# used fails the build.
RUN sh scripts/place-training.sh

RUN yarn build

EXPOSE 3000

CMD ["yarn", "start"]
