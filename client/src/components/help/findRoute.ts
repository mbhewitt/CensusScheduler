// The registry key for a pathname: an exact route, else a dynamic one such as
// /shifts/[timeId]/volunteers.
export const findRoute = (pathname: string, routeList: string[]) =>
  routeList.includes(pathname)
    ? pathname
    : routeList.find((route) =>
        new RegExp(`^${route.replace(/\[[^\]]+\]/g, "[^/]+")}$`).test(pathname)
      );
